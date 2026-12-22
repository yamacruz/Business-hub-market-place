
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = (id) => document.getElementById(id);

$("year").textContent = new Date().getFullYear();

function showPage(pageName) {
  const validPages = ["home", "products", "sell", "about"];
  const page = validPages.includes(pageName) ? pageName : "home";

  document.querySelectorAll(".page").forEach((section) => {
    const active = section.id === page;
    section.hidden = !active;
    section.classList.toggle("active-page", active);
  });

  document.querySelectorAll("[data-page-link]").forEach((link) => {
    link.classList.toggle("active", link.getAttribute("href") === `#${page}`);
  });

  if (page === "products") loadCatalogue();
}

window.addEventListener("hashchange", () => {
  showPage(location.hash.replace("#", ""));
});

showPage(location.hash.replace("#", "") || "home");

// Seller registration and sign in
let createAccountMode = false;

$("toggle-auth").addEventListener("click", () => {
  createAccountMode = !createAccountMode;
  $("auth-title").textContent = createAccountMode ? "Create seller account" : "Seller sign in";
  $("auth-button").textContent = createAccountMode ? "Create account" : "Sign in";
  $("switch-label").textContent = createAccountMode
    ? "Already have an account?"
    : "Do not have an account?";
  $("toggle-auth").textContent = createAccountMode ? "Sign in" : "Create account";
  $("auth-message").textContent = "";
});

$("auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("email").value.trim();
  const password = $("password").value;
  const button = $("auth-button");

  button.disabled = true;
  $("auth-message").textContent = "Please wait...";

  try {
    if (createAccountMode) {
      await createUserWithEmailAndPassword(auth, email, password);
      $("auth-message").textContent = "Account created successfully.";
    } else {
      await signInWithEmailAndPassword(auth, email, password);
      $("auth-message").textContent = "Signed in successfully.";
    }
  } catch (error) {
    $("auth-message").textContent = friendlyError(error);
  } finally {
    button.disabled = false;
  }
});

$("logout-button").addEventListener("click", async () => {
  try {
    await signOut(auth);
    location.hash = "home";
  } catch (error) {
    alert(friendlyError(error));
  }
});

onAuthStateChanged(auth, (user) => {
  $("auth-section").hidden = !!user;
  $("business-section").hidden = !user;

  if (user) {
    $("user-email").textContent = user.email || "";
    loadSellerProducts(user);
  }
});

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "This email already has an account. Please sign in.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Your password must have at least 6 characters.",
    "auth/invalid-credential": "Email or password is incorrect. Please try again.",
    "auth/network-request-failed": "Network error. Check your internet connection."
  };
  return messages[error.code] || error.message || "Something went wrong. Please try again.";
}

// Publish a product
$("product-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const user = auth.currentUser;
  if (!user) {
    $("product-message").textContent = "Please sign in first.";
    return;
  }

  const name = $("product-name").value.trim();
  const price = Number($("product-price").value);
  const description = $("product-description").value.trim();
  const button = $("product-form").querySelector("button[type='submit']");

  if (!name || !description || !Number.isFinite(price) || price <= 0) {
    $("product-message").textContent = "Please enter valid product details and price.";
    return;
  }

  button.disabled = true;
  $("product-message").textContent = "Publishing your product...";

  try {
    await addDoc(collection(db, "products"), {
      name,
      price,
      description,
      userId: user.uid,
      sellerEmail: user.email || "",
      published: true,
      createdAt: Date.now()
    });

    $("product-form").reset();
    $("product-message").textContent = "Your product has been published!";
    await loadCatalogue();
    await loadSellerProducts(user);
  } catch (error) {
    $("product-message").textContent =
      "Could not publish product. Check your Firestore rules and internet connection. " +
      error.message;
  } finally {
    button.disabled = false;
  }
});

function makeProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const title = document.createElement("h3");
  title.textContent = product.name || "Product";

  const price = document.createElement("p");
  price.className = "product-price";
  price.textContent = `UGX ${Number(product.price || 0).toLocaleString("en-UG")}`;

  const description = document.createElement("p");
  description.className = "product-description";
  description.textContent = product.description || "";

  card.append(title, price, description);
  return card;
}

// Public product catalogue
async function loadCatalogue() {
  const list = $("catalogue-list");
  const message = $("catalogue-message");

  if (!list || !message) return;

  list.replaceChildren();
  message.textContent = "Loading products...";

  try {
    const productsQuery = query(
      collection(db, "products"),
      where("published", "==", true)
    );
    const snapshot = await getDocs(productsQuery);

    if (snapshot.empty) {
      message.textContent = "No products have been advertised yet. Check again soon!";
      return;
    }

    const products = snapshot.docs.map((doc) => doc.data());
    products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    products.forEach((product) => list.append(makeProductCard(product)));
    message.textContent = `${products.length} product(s) available.`;
  } catch (error) {
    message.textContent =
      "We could not load products. Please check your Firestore security rules.";
    console.error("Catalogue error:", error);
  }
}

// Products belonging to the signed-in seller
async function loadSellerProducts(user) {
  const list = $("product-list");
  if (!list || !user) return;

  list.replaceChildren();

  try {
    const sellerQuery = query(
      collection(db, "products"),
      where("userId", "==", user.uid)
    );
    const snapshot = await getDocs(sellerQuery);

    if (snapshot.empty) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "You have not advertised any products yet.";
      list.append(empty);
      return;
    }

    const products = snapshot.docs.map((doc) => doc.data());
    products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    products.forEach((product) => list.append(makeProductCard(product)));
  } catch (error) {
    console.error("Seller products error:", error);
    const notice = document.createElement("p");
    notice.textContent = "Could not load your products. Please check your Firestore rules.";
    list.append(notice);
  }
}

// Load the catalogue when the page first opens
loadCatalogue();
