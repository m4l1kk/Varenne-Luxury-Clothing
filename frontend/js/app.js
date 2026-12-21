// Varenne SPA
// 1. On first launch every view in views/ is fetched ONCE and injected into <main id="app">.
// 2. Navigation only toggles which <section> is visible, based on location.hash (#home, #shop, ...).
//    No page reloads and no repeated fetches of views.
// 3. Milestone 4: all data comes from the REST API through api() in js/api.js (AJAX). Pages that need a
//    signed-in user (#profile) or the admin role (#dashboard) are guarded here; the API checks the same
//    rules again (401/403), so hiding a link is never the only protection.

const VIEWS = ["home", "shop", "product", "cart", "login", "register", "profile", "dashboard", "about", "contact"];
const DEFAULT_VIEW = "home";
const GUARDS = { profile: "user", dashboard: "admin" }; // view -> who may open it
const SHOP_STATE = { category: "All", sort: "Newest" };
const STATE = { categories: [], products: [], cart: { items: [], total: 0 }, afterLogin: null };
const priceCache = {}; // product id -> converted prices, so changing the currency does not call the API again

const euro = n => "€" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
// Text from the database is escaped before it goes into innerHTML.
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const look = p => PRODUCT_LOOK[p.id] || CATEGORY_LOOK[p.category_name] || DEFAULT_LOOK;
const categoryName = id => STATE.categories.find(c => Number(c.id) === Number(id))?.name || "";
const shopProducts = () => STATE.products.filter(p => Number(p.is_active) === 1);
const statusLabel = s => s.charAt(0).toUpperCase() + s.slice(1);
const STATUS_BADGE = { pending: "text-bg-light", processing: "text-bg-warning", shipped: "text-bg-dark", delivered: "text-bg-success", cancelled: "text-bg-secondary" };

// ---------- View loading (runs once) ----------
async function loadViews() {
  const app = document.getElementById("app");
  const html = await Promise.all(
    VIEWS.map(name =>
      fetch(`views/${name}.html`).then(res => {
        if (!res.ok) throw new Error(`Could not load view "${name}" (${res.status})`);
        return res.text();
      })
    )
  );

  VIEWS.forEach((name, i) => {
    const section = document.createElement("section");
    section.id = name;
    section.className = "spa-view";
    section.hidden = true;
    section.innerHTML = html[i];
    app.appendChild(section);
  });
  document.getElementById("loader").remove();
}

// ---------- Router ----------
// Hash format: #view or #view/param (e.g. #product/3)
function route() {
  const [name, param] = location.hash.replace("#", "").split("/");
  const view = VIEWS.includes(name) ? name : DEFAULT_VIEW;

  // Route guards (the API refuses the same requests with 401/403 anyway)
  if (GUARDS[view] && !Auth.user()) {
    STATE.afterLogin = location.hash;
    toast("Please sign in to continue.");
    location.hash = "#login";
    return;
  }
  if (GUARDS[view] === "admin" && !Auth.isAdmin()) {
    toast("The dashboard is only for administrators.");
    location.hash = "#home";
    return;
  }

  document.querySelectorAll(".spa-view").forEach(s => (s.hidden = s.id !== view));
  document.querySelectorAll("[data-view]").forEach(a => a.classList.toggle("active", a.dataset.view === view));

  if (view === "product") renderProduct(Number(param) || 1);
  if (view === "cart") renderCart();
  if (view === "profile") renderProfile();
  if (view === "dashboard") renderDashboard();

  // Collapse the mobile menu after navigating
  const nav = document.getElementById("mainNav");
  if (nav.classList.contains("show")) bootstrap.Collapse.getOrCreateInstance(nav).hide();

  document.title = `${view.charAt(0).toUpperCase() + view.slice(1)} | Varenne`;
  window.scrollTo({ top: 0 });
}

// ---------- Signed-in state ----------
function updateAuthUI() {
  const user = Auth.user();
  document.querySelectorAll("[data-auth]").forEach(el => {
    const who = el.dataset.auth;
    el.hidden = who === "guest" ? !!user : who === "user" ? !user : !Auth.isAdmin();
  });
  document.getElementById("navUserName").textContent = user ? user.first_name : "";
}

function logout(message = "You are signed out.") {
  Auth.clear();
  STATE.cart = { items: [], total: 0 };
  updateAuthUI();
  updateCartCount();
  toast(message);
  location.hash = "#home";
}

// ---------- Catalogue (public: GET /categories, GET /products) ----------
async function loadCatalogue() {
  const [categories, products] = await Promise.all([api("GET", "/categories"), api("GET", "/products")]);
  STATE.categories = categories;
  STATE.products = products.map(p => ({ ...p, id: Number(p.id), price: Number(p.price) }));
  renderGrids();
}

function productCard(p, extra = "") {
  const l = look(p);
  return `
    <div class="col-6 col-md-4 col-lg-3">
      <a class="product-card" href="#product/${p.id}">
        <div class="product-img" style="--tone-a:${l.toneA};--tone-b:${l.toneB}">
          <i class="bi ${l.icon}"></i>
        </div>
        <div class="name">${esc(p.name)}</div>
        <div class="price">${euro(p.price)}</div>
      </a>
      ${extra}
    </div>`;
}

function renderGrids() {
  const featured = document.getElementById("featuredGrid");
  const newest = [...shopProducts()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (featured) featured.innerHTML = newest.slice(0, 4).map(p => productCard(p)).join("");

  const cats = document.getElementById("categoryGrid");
  if (cats) cats.innerHTML = STATE.categories.map(c => {
    const l = CATEGORY_LOOK[c.name] || DEFAULT_LOOK;
    return `
    <div class="col-md-4">
      <a href="#shop" class="product-card" data-filter="${esc(c.name)}">
        <div class="product-img category-tile" style="--tone-a:${l.toneA};--tone-b:${l.toneB}">
          <i class="bi ${l.icon}"></i><span class="label">${esc(c.name)}</span>
        </div>
      </a>
    </div>`;
  }).join("");

  const filters = document.getElementById("shopFilters");
  if (filters) filters.innerHTML = ["All", ...STATE.categories.map(c => c.name)].map(name =>
    `<button type="button" class="btn btn-outline-dark btn-sm" data-category="${esc(name)}">${esc(name)}</button>`).join("");

  renderShop();
}

function renderShop(category = SHOP_STATE.category, sort = SHOP_STATE.sort) {
  const grid = document.getElementById("shopGrid");
  if (!grid) return;

  SHOP_STATE.category = category;
  SHOP_STATE.sort = sort;

  let list = shopProducts().filter(p => category === "All" || p.category_name === category);

  if (sort === "Price: low to high") {
    list.sort((a, b) => a.price - b.price);
  } else if (sort === "Price: high to low") {
    list.sort((a, b) => b.price - a.price);
  } else {
    list.sort((a, b) => b.created_at.localeCompare(a.created_at)); // Newest: by created_at from the database
  }

  grid.innerHTML = list.length ? list.map(p => productCard(p)).join("") : `<p class="text-muted">No pieces in this category yet.</p>`;
  document.getElementById("shopCount").textContent = `${list.length} pieces`;
  document.querySelectorAll("#shopFilters .btn").forEach(b =>
    b.classList.toggle("active", b.dataset.category === category));

  const sortSelect = document.getElementById("shopSort");
  if (sortSelect) sortSelect.value = sort;
}

// ---------- Product page: GET /products/{id}, /variants, /reviews ----------
async function renderProduct(id) {
  const root = document.getElementById("product");
  const $ = sel => root.querySelector(`[data-p=${sel}]`);
  root.dataset.id = id;

  let product, variants, reviews;
  try {
    [product, variants, reviews] = await Promise.all([
      api("GET", `/products/${id}`),
      api("GET", `/products/${id}/variants`),
      api("GET", `/products/${id}/reviews`)
    ]);
  } catch (err) {
    $("name").textContent = err.status === 404 ? "This piece is no longer available" : "The piece could not be loaded";
    ["price", "description", "rating", "category", "colors", "sizes", "reviews", "related"].forEach(k => ($(k).innerHTML = ""));
    $("add").disabled = true;
    return toast(err.message);
  }
  if (Number(root.dataset.id) !== id) return; // the user already moved on to another product

  product.category_name = categoryName(product.category_id);
  const l = look(product);
  $("img").style.cssText = `--tone-a:${l.toneA};--tone-b:${l.toneB}`;
  $("icon").className = `bi ${l.icon}`;
  $("category").textContent = product.category_name;
  $("name").textContent = product.name;
  $("price").textContent = euro(product.price);
  $("description").textContent = product.description || "";

  const summary = reviews.summary;
  $("rating").textContent = Number(summary.review_count) > 0
    ? `★ ${summary.average_rating} / 5 from ${summary.review_count} review${summary.review_count == 1 ? "" : "s"}`
    : "No reviews yet";

  const colors = [...new Set(variants.map(v => v.color))];
  $("colors").innerHTML = colors.map(c =>
    `<span class="swatch" title="${esc(c)}" style="background:${COLOR_HEX[c] || "var(--mn-muted)"}"></span>`).join("");

  const firstInStock = variants.findIndex(v => Number(v.stock) > 0);
  $("sizes").innerHTML = variants.length ? variants.map((v, i) => {
    const soldOut = Number(v.stock) === 0;
    return `
    <div class="size-option">
      <input type="radio" name="variant" id="variant-${v.id}" value="${v.id}" ${i === firstInStock ? "checked" : ""} ${soldOut ? "disabled" : ""}>
      <label for="variant-${v.id}" ${soldOut ? 'class="text-decoration-line-through text-muted"' : ""}>${esc(v.size)} · ${esc(v.color)}</label>
    </div>`;
  }).join("") : `<span class="small text-muted">No sizes available.</span>`;
  $("add").disabled = firstInStock === -1;
  $("add").textContent = firstInStock === -1 ? "Sold out" : "Add to bag";

  root.querySelector("#currencySelect").value = "EUR";
  root.querySelector("#currencySelect").dataset.id = id;
  $("converted").textContent = "Choose a currency to see the converted price.";

  renderReviews(reviews.reviews);
  $("related").innerHTML = shopProducts()
    .filter(x => Number(x.category_id) === Number(product.category_id) && x.id !== id)
    .slice(0, 4).map(p => productCard(p)).join("");
}

function renderReviews(list) {
  const box = document.querySelector("#product [data-p=reviews]");
  box.innerHTML = list.length ? list.map(r => `
    <div class="mb-4">
      <div class="text-gold mb-1">${'<i class="bi bi-star-fill"></i>'.repeat(r.rating)}${'<i class="bi bi-star"></i>'.repeat(5 - r.rating)}</div>
      <p class="mb-1">${esc(r.comment)}</p>
      <p class="small text-muted">${esc(r.first_name)}, ${esc(r.created_at.slice(0, 10))}</p>
    </div>`).join("") : `<p class="text-muted small mb-4">Be the first to review this piece.</p>`;
}

// External API feature: asks the backend for the product price in other currencies (AJAX).
// If the backend or Frankfurter is down, a friendly message is shown and the EUR price stays.
async function showConvertedPrice(productId, currency) {
  const output = document.querySelector("#product [data-p=converted]");
  if (currency === "EUR") {
    output.textContent = "Prices are set in euro.";
    return;
  }
  output.textContent = "Loading today's rate…";
  try {
    if (!priceCache[productId]) {
      priceCache[productId] = await api("GET", `/products/${productId}/prices`);
    }
    const data = priceCache[productId];
    const amount = data.prices[currency].toLocaleString("en-US", { style: "currency", currency });
    output.textContent = `≈ ${amount} (rate of ${data.date})`;
  } catch (err) {
    // The real reason is in backend/logs/error.log; the customer gets a plain message.
    console.warn("Currency conversion failed:", err);
    output.textContent = "Live exchange rates are not available right now. Prices are shown in EUR.";
  }
}

// ---------- Bag and checkout: /users/{id}/cart, /cart-items, /orders ----------
async function refreshCartCount() {
  const user = Auth.user();
  if (!user) return updateCartCount();
  try {
    STATE.cart = await api("GET", `/users/${user.id}/cart`);
  } catch {
    STATE.cart = { items: [], total: 0 };
  }
  updateCartCount();
}

function updateCartCount() {
  document.getElementById("cartCount").textContent = STATE.cart.items.reduce((n, i) => n + Number(i.quantity), 0);
}

async function renderCart() {
  const list = document.getElementById("cartItems");
  const form = document.getElementById("checkoutForm");
  const user = Auth.user();
  form.hidden = !user;
  if (!user) {
    list.innerHTML = `<p class="text-center text-muted py-5">Your bag is kept with your account. <a href="#login">Sign in</a> or <a href="#register">create an account</a> to start shopping.</p>`;
    return setCartTotals(0);
  }

  list.innerHTML = `<p class="text-muted py-5 text-center">Loading your bag…</p>`;
  try {
    const [cart, addresses] = await Promise.all([api("GET", `/users/${user.id}/cart`), api("GET", `/users/${user.id}/addresses`)]);
    STATE.cart = cart;
    fillAddressSelect(addresses);
  } catch (err) {
    list.innerHTML = `<p class="text-center text-danger py-5">${esc(err.message)}</p>`;
    return;
  }
  updateCartCount();

  const items = STATE.cart.items;
  form.hidden = !items.length;
  list.innerHTML = items.length ? items.map(item => {
    const p = STATE.products.find(x => x.id === Number(item.product_id)) || { id: Number(item.product_id) };
    const l = look(p);
    return `
      <div class="d-flex gap-3 py-4 border-bottom">
        <div class="product-img flex-shrink-0" style="width:96px;--tone-a:${l.toneA};--tone-b:${l.toneB}"><i class="bi ${l.icon} fs-4"></i></div>
        <div class="flex-grow-1">
          <div class="d-flex justify-content-between gap-2">
            <a href="#product/${item.product_id}" class="display-serif fs-5 text-decoration-none">${esc(item.name)}</a>
            <span>${euro(item.line_total)}</span>
          </div>
          <div class="small text-muted mb-2">${esc(item.size)} · ${esc(item.color)}</div>
          <div class="d-flex align-items-center gap-2">
            <button class="btn btn-outline-dark btn-sm" data-cart="dec" data-id="${item.id}" data-qty="${item.quantity}" aria-label="Decrease">−</button>
            <span>${item.quantity}</span>
            <button class="btn btn-outline-dark btn-sm" data-cart="inc" data-id="${item.id}" data-qty="${item.quantity}" aria-label="Increase">+</button>
            <button class="btn btn-link btn-sm text-muted ms-auto" data-cart="remove" data-id="${item.id}">Remove</button>
          </div>
        </div>
      </div>`;
  }).join("") : `<p class="text-center text-muted py-5">Your bag is empty. <a href="#shop">Discover the collection</a>.</p>`;
  setCartTotals(STATE.cart.total);
}

function setCartTotals(total) {
  document.getElementById("cartSubtotal").textContent = euro(total);
  document.getElementById("cartShipping").textContent = "Complimentary";
  document.getElementById("cartTotal").textContent = euro(total);
}

function fillAddressSelect(addresses) {
  const select = document.getElementById("coAddressSelect");
  select.innerHTML = addresses.map(a =>
    `<option value="${a.id}">${esc(a.street)}, ${esc(a.postal_code)} ${esc(a.city)}${Number(a.is_default) ? " (default)" : ""}</option>`).join("")
    + `<option value="new">A new address…</option>`;
  toggleNewAddress();
}

// The new-address fields are only shown (and required) when "A new address…" is chosen.
function toggleNewAddress() {
  const isNew = document.getElementById("coAddressSelect").value === "new";
  const box = document.getElementById("coNewAddress");
  box.hidden = !isNew;
  box.querySelectorAll("input").forEach(i => (i.required = isNew));
}

async function changeCartLine(button) {
  const id = button.dataset.id;
  const qty = Number(button.dataset.qty);
  try {
    if (button.dataset.cart === "remove" || (button.dataset.cart === "dec" && qty <= 1)) {
      await api("DELETE", `/cart-items/${id}`);
    } else {
      await api("PUT", `/cart-items/${id}`, { quantity: button.dataset.cart === "inc" ? qty + 1 : qty - 1 });
    }
  } catch (err) {
    toast(err.message); // e.g. 409 "Only 2 left in stock for this size and colour"
  }
  renderCart();
}

async function checkout(form) {
  let addressId = document.getElementById("coAddressSelect").value;
  if (addressId === "new") {
    const hasDefault = document.querySelectorAll("#coAddressSelect option").length > 1;
    const address = await api("POST", "/addresses", { ...formValues(document.getElementById("coNewAddress")), is_default: !hasDefault });
    addressId = address.id;
  }
  // Only the address is sent: the server takes the lines, prices and total from the database.
  const order = await api("POST", "/orders", { address_id: Number(addressId) });
  form.reset();
  STATE.cart = { items: [], total: 0 };
  updateCartCount();
  toast(`Thank you. Order VR-${order.id} is placed (${euro(order.total)}).`);
  await loadCatalogue(); // stock changed
  location.hash = "#profile";
  bootstrap.Tab.getOrCreateInstance(document.querySelector('[data-bs-target="#pf-orders"]')).show();
}

// ---------- Profile: /users/{id}, /orders, /addresses, /wishlist ----------
async function renderProfile() {
  const user = Auth.user();
  if (!user) return;
  document.getElementById("pfName").textContent = user.first_name;
  try {
    const [me, orders, addresses, wishlist] = await Promise.all([
      api("GET", `/users/${user.id}`),
      api("GET", `/users/${user.id}/orders`),
      api("GET", `/users/${user.id}/addresses`),
      api("GET", `/users/${user.id}/wishlist`)
    ]);
    const form = document.getElementById("profileForm");
    ["first_name", "last_name", "email", "phone"].forEach(f => (form.elements[f].value = me[f] || ""));
    form.elements.password.value = "";

    document.getElementById("pfOrders").innerHTML = orders.length ? orders.map(o => `
      <tr><td class="ps-4">VR-${o.id}</td><td>${esc(o.created_at.slice(0, 10))}</td><td>${euro(o.total)}</td>
        <td><span class="badge badge-status ${STATUS_BADGE[o.status]}">${statusLabel(o.status)}</span></td></tr>`).join("")
      : `<tr><td colspan="4" class="ps-4 text-muted">No orders yet.</td></tr>`;

    document.getElementById("pfAddresses").innerHTML = addresses.length ? addresses.map(a => `
      <div class="col-md-6">
        <div class="card card-body p-4 h-100">
          <span class="eyebrow mb-2">${Number(a.is_default) ? "Default shipping" : "Address"}</span>
          <p class="mb-3">${esc(a.street)}<br>${esc(a.postal_code)} ${esc(a.city)}<br>${esc(a.country)}</p>
          <div class="d-flex gap-2 mt-auto">
            ${Number(a.is_default) ? "" : `<button class="btn btn-outline-dark btn-sm" data-address="default" data-id="${a.id}">Make default</button>`}
            <button class="btn btn-link btn-sm text-muted" data-address="delete" data-id="${a.id}">Delete</button>
          </div>
        </div>
      </div>`).join("") : `<p class="text-muted">No saved addresses yet.</p>`;

    document.getElementById("pfWishlist").innerHTML = wishlist.length ? wishlist.map(w =>
      productCard({ ...w, id: Number(w.product_id), category_name: STATE.products.find(p => p.id === Number(w.product_id))?.category_name },
        `<button class="btn btn-link btn-sm text-muted px-0" data-wish-remove="${w.id}">Remove</button>`)).join("")
      : `<p class="text-muted">Your wishlist is empty. Tap "Add to wishlist" on any piece.</p>`;
  } catch (err) {
    toast(err.message);
  }
}

async function addressAction(button) {
  try {
    if (button.dataset.address === "delete") {
      if (!confirm("Delete this address?")) return;
      await api("DELETE", `/addresses/${button.dataset.id}`);
    } else {
      await api("PUT", `/addresses/${button.dataset.id}`, { is_default: true });
    }
    renderProfile();
  } catch (err) {
    toast(err.message);
  }
}

// ---------- Admin dashboard: see js/admin.js ----------

// ---------- Forms ----------
// Named inputs of a form (or any element) as an object; checkboxes become true/false.
function formValues(root) {
  const data = {};
  root.querySelectorAll("[name]").forEach(el => {
    data[el.name] = el.type === "checkbox" ? el.checked : el.type === "password" ? el.value : el.value.trim();
  });
  return data;
}

function showFormError(form, message) {
  const box = form.querySelector("[data-form-error]");
  if (!box) return message && toast(message);
  box.textContent = message;
  box.classList.toggle("d-none", !message);
}

// Each form sends its data to the API; the error text from the backend is shown in the form.
const FORM_HANDLERS = {
  async loginForm(form) {
    const { remember, ...credentials } = formValues(form);
    const data = await api("POST", "/auth/login", credentials);
    Auth.save(data, remember);
    afterSignIn(`Welcome back, ${data.user.first_name}.`, data.user.role === "admin" ? "#dashboard" : "#shop");
  },
  async registerForm(form) {
    const values = formValues(form);
    if (!values.phone) delete values.phone; // optional: store NULL instead of an empty text
    const data = await api("POST", "/auth/register", values);
    Auth.save(data, false);
    afterSignIn(`Welcome to Varenne, ${data.user.first_name}.`, "#shop");
  },
  async profileForm(form) {
    const values = formValues(form);
    if (!values.password) delete values.password;
    const user = await api("PUT", `/users/${Auth.user().id}`, values);
    Auth.save({ ...Auth.get(), user: { ...Auth.user(), first_name: user.first_name, email: user.email } }, !!localStorage.getItem(AUTH_KEY));
    updateAuthUI();
    toast("Your details are saved.");
    renderProfile();
  },
  async addressForm(form) {
    await api("POST", "/addresses", formValues(form));
    toast("Address saved.");
    renderProfile();
  },
  async checkoutForm(form) {
    await checkout(form);
  },
  async reviewForm(form) {
    const productId = Number(document.getElementById("product").dataset.id);
    const values = formValues(form);
    await api("POST", "/reviews", { product_id: productId, rating: Number(values.rating), comment: values.comment });
    toast("Thank you for your review.");
    renderProduct(productId);
  },
  async entityForm(form) {
    await saveEntity(form); // admin dashboard (js/admin.js)
  }
};
const NEEDS_LOGIN = ["profileForm", "addressForm", "checkoutForm", "reviewForm"];

function afterSignIn(message, fallback) {
  updateAuthUI();
  refreshCartCount();
  toast(message);
  location.hash = STATE.afterLogin || fallback;
  STATE.afterLogin = null;
}

function requireSignIn(message) {
  if (Auth.user()) return true;
  STATE.afterLogin = location.hash;
  toast(message);
  location.hash = "#login";
  return false;
}

function toast(message) {
  document.getElementById("appToastBody").textContent = message;
  bootstrap.Toast.getOrCreateInstance(document.getElementById("appToast")).show();
}

// ---------- Event delegation (works for content injected after load) ----------
function bindEvents() {
  document.addEventListener("click", async e => {
    const filter = e.target.closest("[data-category]");
    if (filter) return renderShop(filter.dataset.category, SHOP_STATE.sort);

    const catTile = e.target.closest("[data-filter]");
    if (catTile) renderShop(catTile.dataset.filter, SHOP_STATE.sort);

    if (e.target.closest("[data-action=logout]")) return logout();

    const add = e.target.closest("[data-p=add]");
    if (add) {
      if (!requireSignIn("Please sign in to add pieces to your bag.")) return;
      const variant = document.querySelector("#product input[name=variant]:checked");
      if (!variant) return toast("Please choose a size and colour.");
      try {
        await api("POST", "/cart-items", { variant_id: Number(variant.value), quantity: 1 });
        await refreshCartCount();
        toast("Added to your bag.");
      } catch (err) {
        toast(err.message);
      }
      return;
    }

    if (e.target.closest("[data-p=wish]")) {
      if (!requireSignIn("Please sign in to save pieces to your wishlist.")) return;
      try {
        await api("POST", "/wishlist-items", { product_id: Number(document.getElementById("product").dataset.id) });
        toast("Saved to your wishlist.");
      } catch (err) {
        toast(err.message); // 409: already in the wishlist
      }
      return;
    }

    const cartBtn = e.target.closest("[data-cart]");
    if (cartBtn) return changeCartLine(cartBtn);

    const addressBtn = e.target.closest("[data-address]");
    if (addressBtn) return addressAction(addressBtn);

    const wishRemove = e.target.closest("[data-wish-remove]");
    if (wishRemove) {
      e.preventDefault();
      try {
        await api("DELETE", `/wishlist-items/${wishRemove.dataset.wishRemove}`);
        renderProfile();
      } catch (err) {
        toast(err.message);
      }
      return;
    }

    adminClick(e.target); // dashboard buttons (js/admin.js)
  });

  document.addEventListener("change", async e => {
    if (e.target.matches("#shopSort")) {
      renderShop(SHOP_STATE.category, e.target.value);
    }
    if (e.target.matches("#currencySelect")) {
      showConvertedPrice(Number(e.target.dataset.id), e.target.value);
    }
    if (e.target.matches("#coAddressSelect")) {
      toggleNewAddress();
    }
  });

  // Validate with Bootstrap styles, then send the form to the API (FORM_HANDLERS).
  // Forms without a handler (contact, newsletter) have no endpoint yet and only show their notice.
  document.addEventListener("submit", async e => {
    const form = e.target;
    e.preventDefault();
    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      return;
    }
    form.classList.remove("was-validated");

    // getAttribute("id"), not form.id: an input named "id" inside a form would hide form.id.
    const formId = form.getAttribute("id");
    const handler = FORM_HANDLERS[formId];
    if (!handler) {
      form.reset();
      return toast(form.dataset.success || "Thank you.");
    }
    if (NEEDS_LOGIN.includes(formId) && !requireSignIn("Please sign in first.")) return;

    const button = form.querySelector("button:not([type=button])");
    button.disabled = true;
    showFormError(form, "");
    try {
      await handler(form);
      if (["loginForm", "registerForm", "addressForm", "reviewForm"].includes(formId)) form.reset();
    } catch (err) {
      showFormError(form, err.message);
    } finally {
      button.disabled = false;
    }
  });

  // api() raises this when a request with a token gets 401 (expired or invalid token).
  document.addEventListener("auth:expired", () => {
    STATE.cart = { items: [], total: 0 };
    updateAuthUI();
    updateCartCount();
    toast("Your session has expired. Please sign in again.");
    location.hash = "#login";
  });

  window.addEventListener("hashchange", route);
}

// ---------- Boot ----------
(async function init() {
  try {
    await loadViews();
  } catch (err) {
    document.getElementById("app").innerHTML = `
      <div class="container py-5 text-center">
        <h2>Views could not be loaded</h2>
        <p class="text-muted">${esc(err.message)}. Open the site through a web server (e.g. XAMPP: http://localhost/.../frontend/), not as a file:// path.</p>
      </div>`;
    console.error(err);
    return;
  }
  bindEvents();
  updateAuthUI();
  try {
    await loadCatalogue();
  } catch (err) {
    console.error(err);
    toast(`The collection could not be loaded: ${err.message}`);
  }
  refreshCartCount();
  route();
})();
