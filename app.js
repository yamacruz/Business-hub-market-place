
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

// CONNECT TO FIREBASE
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// PAGE ELEMENTS
const emailInput = document.getElementById("seller-email");
const passwordInput = document.getElementById("seller-password");

const authMessage = document.getElementById("auth-message");
const publishMessage = document.getElementById("publish-message");
const catalogueList = document.getElementById("catalogue-list");
const catalogueMessage = document.getElementById("catalogue-message");
const myProducts = document.getElementById("my-products");

// SHOW MESSAGES
function showMessage(element, message) {
  if (element) element.textContent = message;
}

// REGISTER SELLER
document.getElementById("register-button").addEventListener("click", async () => {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage(authMessage, "Enter your email and password.");
    return;
  }

  if (password.length < 6) {
    showMessage(authMessage, "Password must have at least 6 characters.");
    return;
  }

  try {
    await createUserWithEmailAndPassword(auth, email, password);
    showMessage(authMessage, "Account created successfully!");
  } catch (error) {
    showMessage(authMessage, error.message);
  }
});

// SELLER LOGIN
document.getElementById("login-button").addEventListener("click", async () => {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage(authMessage, "Enter your email and password.");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    showMessage(authMessage, "Welcome! You are signed in.");
  } catch (error) {
    showMessage(authMessage, error.message);
  }
});

// SELLER LOGOUT
document.getElementById("logout-button").addEventListener("click", async () => {
  try {
    await signOut(auth);
    showMessage(authMessage, "You have signed out.");
  } catch (error) {
    showMessage(authMessage, error.message);
  }
});

// PUBLISH PRODUCT
document.getElementById("publish-button").addEventListener("click", async () => {
  const user = auth.currentUser;

  if (!user) {
    showMessage(publishMessage, "Please sign in before publishing.");
    return;
  }

  const name = document.getElementById("product-name").value.trim();
  const price = Number(document.getElementById("product-price").value);
  const description = document.getElementById("product-description").value.trim();

  if (!name || !description || !Number.isFinite(price) || price <= 0) {
    showMessage(publishMessage, "Enter a product name, valid price and description.");
    return;
  }

  try {
    await addDoc(collection(db, "products"), {
      name,
      price,
      description,
      userId: user.uid,
      sellerEmail: user.email,
      published: true,
      createdAt: Date.now()
    });

    showMessage(publishMessage, "Your product has been published!");

    document.getElementById("product-name").value = "";
    document.getElementById("product-price").value = "";
    document.getElementById("product-description").value = "";

    await loadProducts();
    await loadMyProducts();
  } catch (error) {
    showMessage(publishMessage, "Could not publish: " + error.message);
  }
});

// LOAD PUBLIC PRODUCTS FOR ALL VISITORS
async function loadProducts() {
  if (!catalogueList || !catalogueMessage) return;

  catalogueList.replaceChildren();
  showMessage(catalogueMessage, "Loading products...");

  try {
    const productsQuery = query(
      collection(db, "products"),
      where("published", "==", true)
    );

    const snapshot = await getDocs(productsQuery);

    if (snapshot.empty) {
      showMessage(catalogueMessage, "No products have been published yet. Check again soon!");
      return;
    }

    const products = snapshot.docs.map(document => document.data());
    products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    showMessage(catalogueMessage, "");

    products.forEach(product => {
      const card = document.createElement("article");
      card.className = "product-card";

      const title = document.createElement("h3");
      title.textContent = product.name || "Product";

      const price = document.createElement("p");
      price.textContent = "UGX " + Number(product.price || 0).toLocaleString();

      const description = document.createElement("p");
      description.textContent = product.description || "";

      const seller = document.createElement("small");
      seller.textContent = "Seller: " + (product.sellerEmail || "Business Hub seller");

      card.append(title, price, description, seller);
      catalogueList.appendChild(card);
    });
  } catch (error) {
    showMessage(catalogueMessage, "Unable to load products: " + error.message);
  }
}

// LOAD THE SIGNED-IN SELLER'S PRODUCTS
async function loadMyProducts() {
  if (!myProducts) return;

  myProducts.replaceChildren();

  const user = auth.currentUser;

  if (!user) {
    myProducts.textContent = "Sign in to see your products.";
    return;
  }

  try {
    const sellerQuery = query(
      collection(db, "products"),
      where("userId", "==", user.uid)
    );

    const snapshot = await getDocs(sellerQuery);

    if (snapshot.empty) {
      myProducts.textContent = "You have not published any products yet.";
      return;
    }

    snapshot.forEach(document => {
      const product = document.data();
      const item = document.createElement("p");
      item.textContent = (product.name || "Product") + " — UGX " +
        Number(product.price || 0).toLocaleString();
      myProducts.appendChild(item);
    });
  } catch (error) {
    myProducts.textContent = "Unable to load your products: " + error.message;
  }
}

// WATCH LOGIN STATUS
onAuthStateChanged(auth, async user => {
  if (user) {
    showMessage(authMessage, "Signed in as " + user.email);
  } else {
    myProducts.textContent = "Sign in to see your products.";
  }

  await loadMyProducts();
});

// LOAD PUBLIC PRODUCTS WHEN WEBSITE OPENS
loadProducts();
