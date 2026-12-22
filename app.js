import { initializeApp } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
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

const authSection = document.getElementById("auth-section");
const businessSection = document.getElementById("business-section");
const authForm = document.getElementById("auth-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const authButton = document.getElementById("auth-button");
const authTitle = document.getElementById("auth-title");
const toggleAuth = document.getElementById("toggle-auth");
const authMessage = document.getElementById("auth-message");
const userEmail = document.getElementById("user-email");
const logoutButton = document.getElementById("logout-button");
const productForm = document.getElementById("product-form");
const productName = document.getElementById("product-name");
const productPrice = document.getElementById("product-price");
const productDescription = document.getElementById("product-description");
const productList = document.getElementById("product-list");
const productMessage = document.getElementById("product-message");

let isRegistering = true;

toggleAuth.addEventListener("click", () => {
  isRegistering = !isRegistering;

  authTitle.textContent = isRegistering
    ? "Create your account"
    : "Sign in to Business Hub";

  authButton.textContent = isRegistering
    ? "Register"
    : "Sign in";

  toggleAuth.textContent = isRegistering
    ? "Already have an account? Sign in"
    : "New here? Create an account";

  authMessage.textContent = "";
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  authButton.disabled = true;
  authMessage.textContent = "Please wait...";

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  try {
    if (isRegistering) {
      await createUserWithEmailAndPassword(auth, email, password);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }

    authMessage.textContent = "";
    authForm.reset();
  } catch (error) {
    authMessage.textContent = error.message;
  } finally {
    authButton.disabled = false;
  }
});

onAuthStateChanged(auth, async (user) => {
  if (user) {
    authSection.hidden = true;
    businessSection.hidden = false;
    userEmail.textContent = user.email || "";
    await loadProducts(user);
  } else {
    authSection.hidden = false;
    businessSection.hidden = true;
    userEmail.textContent = "";
    productList.replaceChildren();
  }
});

logoutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    productMessage.textContent = error.message;
  }
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const user = auth.currentUser;

  if (!user) {
    productMessage.textContent = "Please sign in first.";
    return;
  }

  const name = productName.value.trim();
  const price = Number(productPrice.value);
  const description = productDescription.value.trim();

  if (!name || !Number.isFinite(price) || price < 0) {
    productMessage.textContent = "Enter a valid product name and price.";
    return;
  }

  const saveButton = productForm.querySelector("button[type='submit']");
  saveButton.disabled = true;
  productMessage.textContent = "Saving product...";

  try {
    await addDoc(collection(db, "products"), {
      name,
      price,
      description,
      userId: user.uid,
      createdAt: Date.now()
    });

    productForm.reset();
    productMessage.textContent = "Product saved successfully.";
    await loadProducts(user);
  } catch (error) {
    productMessage.textContent = error.message;
  } finally {
    saveButton.disabled = false;
  }
});

async function loadProducts(user) {
  productList.replaceChildren();

  try {
    const productsQuery = query(
      collection(db, "products"),
      where("userId", "==", user.uid)
    );

    const snapshot = await getDocs(productsQuery);

    if (snapshot.empty) {
      productList.textContent = "You have not added any products yet.";
      return;
    }

    const products = snapshot.docs.map((document) => document.data());

    products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    products.forEach((product) => {
      const card = document.createElement("div");
      card.className = "product";

      const heading = document.createElement("h3");
      heading.textContent = product.name || "Unnamed product";

      const price = document.createElement("p");
      price.textContent =
        "Price: UGX " + Number(product.price || 0).toLocaleString("en-UG");

      const description = document.createElement("p");
      description.textContent = product.description || "No description";

      card.append(heading, price, description);
      productList.appendChild(card);
    });
  } catch (error) {
    productList.textContent = "Could not load products: " + error.message;
  }
}
