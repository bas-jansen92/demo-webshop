const PRODUCTS = {
  apple: { id: "apple", name: "Apple", emoji: "🍏", unitPriceCents: 45 },
  banana: { id: "banana", name: "Banana", emoji: "🍌", unitPriceCents: 65 },
  lemon: { id: "lemon", name: "Lemon", emoji: "🍋", unitPriceCents: 25 },
};

function formatEuroFromCents(cents) {
  return `€${(cents / 100).toFixed(2)}`;
}

function normalizeBasket(rawBasket) {
  if (!Array.isArray(rawBasket)) return [];

  const map = {};

  rawBasket.forEach((entry) => {
    if (typeof entry === "string") {
      const product = PRODUCTS[entry];
      if (!product) return;

      if (!map[product.id]) {
        map[product.id] = {
          id: product.id,
          name: product.name,
          unitPriceCents: product.unitPriceCents,
          quantity: 0,
        };
      }
      map[product.id].quantity += 1;
      return;
    }

    if (!entry || typeof entry !== "object" || typeof entry.id !== "string") {
      return;
    }

    const product = PRODUCTS[entry.id];
    if (!product) return;

    const quantity = Number.isInteger(entry.quantity) ? entry.quantity : 0;
    if (quantity <= 0) return;

    map[product.id] = {
      id: product.id,
      name: product.name,
      unitPriceCents: product.unitPriceCents,
      quantity,
    };
  });

  return Object.values(map);
}

function getBasket() {
  try {
    const basket = localStorage.getItem("basket");
    if (!basket) return [];
    const parsed = JSON.parse(basket);
    return normalizeBasket(parsed);
  } catch (error) {
    console.warn("Error parsing basket from localStorage:", error);
    return [];
  }
}

function saveBasket(basket) {
  localStorage.setItem("basket", JSON.stringify(normalizeBasket(basket)));
}

function setBasketItemQuantity(productId, nextQuantity) {
  const product = PRODUCTS[productId];
  if (!product) return;

  const basket = getBasket();
  const existingItem = basket.find((item) => item.id === productId);
  const quantity = Math.max(0, Math.trunc(nextQuantity));

  if (!existingItem && quantity > 0) {
    basket.push({
      id: product.id,
      name: product.name,
      unitPriceCents: product.unitPriceCents,
      quantity,
    });
  } else if (existingItem) {
    existingItem.quantity = quantity;
    existingItem.name = product.name;
    existingItem.unitPriceCents = product.unitPriceCents;
  }

  const filtered = basket.filter((item) => item.quantity > 0);
  saveBasket(filtered);
}

function removeFromBasket(productId) {
  setBasketItemQuantity(productId, 0);
}

function addToBasket(product) {
  const productConfig = PRODUCTS[product];
  if (!productConfig) return;

  const basket = getBasket();
  const existingItem = basket.find((item) => item.id === productConfig.id);

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    basket.push({
      id: productConfig.id,
      name: productConfig.name,
      unitPriceCents: productConfig.unitPriceCents,
      quantity: 1,
    });
  }

  saveBasket(basket);
}

function clearBasket() {
  localStorage.removeItem("basket");
}

function renderBasket() {
  const basket = getBasket();
  const basketList = document.getElementById("basketList");
  const basketTotal = document.getElementById("basketTotal");
  const cartButtonsRow = document.querySelector(".cart-buttons-row");
  if (!basketList) return;
  basketList.innerHTML = "";
  if (basket.length === 0) {
    basketList.innerHTML = "<li>No products in basket.</li>";
    if (basketTotal) basketTotal.textContent = `Total: ${formatEuroFromCents(0)}`;
    if (cartButtonsRow) cartButtonsRow.style.display = "none";
    return;
  }

  let totalCents = 0;
  basket.forEach((product) => {
    const item = PRODUCTS[product.id];
    if (!item) return;

    const subtotalCents = product.unitPriceCents * product.quantity;
    totalCents += subtotalCents;

    const li = document.createElement("li");
    li.className = "basket-item";
    li.innerHTML = `
      <div class="basket-item-main">
        <span class="basket-emoji">${item.emoji}</span>
        <div class="basket-item-details">
          <div class="basket-item-title">${product.name} ${formatEuroFromCents(
      product.unitPriceCents
    )}</div>
          <div class="basket-item-meta">
            Quantity: ${product.quantity} | Subtotal: ${formatEuroFromCents(subtotalCents)}
          </div>
        </div>
      </div>
      <div class="basket-item-actions" role="group" aria-label="Quantity controls for ${product.name}">
        <button class="qty-btn" data-action="decrease" data-product-id="${product.id}" aria-label="Decrease ${product.name} quantity by one">-1</button>
        <button class="qty-btn" data-action="increase" data-product-id="${product.id}" aria-label="Increase ${product.name} quantity by one">+1</button>
        <button class="remove-btn" data-action="remove" data-product-id="${product.id}" aria-label="Remove ${product.name} from basket">Remove</button>
      </div>
    `;
    basketList.appendChild(li);
  });

  if (basketTotal) basketTotal.textContent = `Total: ${formatEuroFromCents(totalCents)}`;
  if (cartButtonsRow) cartButtonsRow.style.display = "flex";
}

function renderBasketIndicator() {
  const basket = getBasket();
  const basketCount = basket.reduce((sum, item) => sum + item.quantity, 0);
  let indicator = document.querySelector(".basket-indicator");
  if (!indicator) {
    const basketLink = document.querySelector(".basket-link");
    if (!basketLink) return;
    indicator = document.createElement("span");
    indicator.className = "basket-indicator";
    basketLink.appendChild(indicator);
  }
  if (basketCount > 0) {
    indicator.textContent = basketCount;
    indicator.style.display = "flex";
  } else {
    indicator.style.display = "none";
  }
}

// Call this on page load and after basket changes
if (document.readyState !== "loading") {
  renderBasketIndicator();
} else {
  document.addEventListener("DOMContentLoaded", renderBasketIndicator);
}

// Patch basket functions to update indicator
const origAddToBasket = window.addToBasket;
window.addToBasket = function (product) {
  origAddToBasket(product);
  renderBasketIndicator();
};
const origClearBasket = window.clearBasket;
window.clearBasket = function () {
  origClearBasket();
  renderBasketIndicator();
};

document.addEventListener("click", function (event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (!target.dataset.productId || !target.dataset.action) return;

  const productId = target.dataset.productId;
  const action = target.dataset.action;
  const basket = getBasket();
  const item = basket.find((basketItem) => basketItem.id === productId);
  if (!item && action !== "increase") return;

  if (action === "increase") {
    const currentQty = item ? item.quantity : 0;
    setBasketItemQuantity(productId, currentQty + 1);
  } else if (action === "decrease") {
    setBasketItemQuantity(productId, item.quantity - 1);
  } else if (action === "remove") {
    removeFromBasket(productId);
  } else {
    return;
  }

  renderBasket();
  renderBasketIndicator();
});
