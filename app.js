
import { initializeApp } from
"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const form = document.getElementById("product-form");
const list = document.getElementById("product-list");

async function showProducts() {
  list.innerHTML = "";

  const productsQuery = query(
    collection(db, "products"),
    orderBy("createdAt", "desc")
  );

  const snapshot = await getDocs(productsQuery);

  snapshot.forEach((doc) => {
    const product = doc.data();
    const item = document.createElement("p");

    item.textContent =
      product.name + " - UGX " +
      Number(product.price).toLocaleString("en-UG");

    list.appendChild(item);
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name =
    document.getElementById("product-name").value.trim();

  const price =
    Number(document.getElementById("product-price").value);

  const description =
    document.getElementById("product-description").value.trim();

  if (!name || !Number.isFinite(price) || price < 0) {
    alert("Enter a valid product name and price.");
    return;
  }

  try {
    await addDoc(collection(db, "products"), {
      name,
      price,
      description,
      createdAt: Date.now()
    });

    form.reset();
    await showProducts();

  } catch (error) {
    console.error(error);
    alert("Unable to save product. Check your Firebase database rules.");
  }
});

showProducts().catch(console.error);
