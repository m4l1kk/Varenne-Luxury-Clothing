// Admin dashboard: create, read, update and delete for all 10 entities (Milestone 4).
// ENTITIES describes each entity once (endpoint, table columns, form fields). The same few functions below
// draw the table, open the form, save and delete for every entity, so there is no copied CRUD code.
//
// Field options:  type       text (default), email, password, number, textarea, checkbox, select
//                 from       select filled from another entity (foreign key), e.g. from: "categories"
//                 options    select with fixed values
//                 required   true, or "create" when it is only required for a new row
//                 createOnly the API does not let it change later, so it is locked when editing
//                 nullable   an empty value is sent as null (otherwise an empty optional field is left out)

const ADMIN = { entity: "orders", editing: null, rows: {} }; // rows: entity name -> array from the API

// Text shown for a foreign key, e.g. user_id 2 -> "Amina Hodzic"
const adminFind = (entity, id) => (ADMIN.rows[entity] || []).find(row => Number(row.id) === Number(id));
const adminLabel = (entity, id) => {
  const row = adminFind(entity, id);
  return row ? ENTITIES[entity].label(row) : id ? `#${id}` : "–";
};
const yesNo = value => (Number(value) ? "Yes" : "No");
const day = value => String(value || "").slice(0, 10);

const ENTITIES = {
  orders: {
    title: "Orders", one: "order", path: "/orders",
    label: o => `VR-${o.id}`,
    note: "A new order is made from the customer's bag: the server takes the lines, prices and total from the database.",
    columns: {
      Order: o => `VR-${o.id}`, Customer: o => o.customer, Date: o => day(o.created_at),
      Total: o => euro(o.total), Status: o => statusLabel(o.status)
    },
    fields: [
      { name: "user_id", label: "Customer", from: "users", required: true, createOnly: true },
      { name: "address_id", label: "Delivery address", from: "addresses", nullable: true },
      { name: "status", label: "Status", options: ["pending", "processing", "shipped", "delivered", "cancelled"], editOnly: true }
    ]
  },
  order_items: {
    title: "Order items", one: "order item", path: "/order-items",
    label: i => `#${i.id}`,
    columns: {
      Order: i => `VR-${i.order_id}`, Piece: i => adminLabel("variants", i.variant_id),
      Quantity: i => i.quantity, "Unit price": i => euro(i.unit_price)
    },
    fields: [
      { name: "order_id", label: "Order", from: "orders", required: true, createOnly: true },
      { name: "variant_id", label: "Piece", from: "variants", required: true },
      { name: "quantity", label: "Quantity", type: "number", min: 1, step: 1, required: true },
      { name: "unit_price", label: "Unit price (€, empty = product price)", type: "number", min: 0.01, step: 0.01 }
    ]
  },
  products: {
    title: "Products", one: "product", path: "/products",
    label: p => p.name,
    note: "Add sizes, colours and stock for a product in the Variants tab.",
    columns: {
      Product: p => p.name, Category: p => p.category_name, Price: p => euro(p.price),
      Stock: p => ADMIN.rows.variants.filter(v => Number(v.product_id) === Number(p.id)).reduce((sum, v) => sum + Number(v.stock), 0),
      Visible: p => yesNo(p.is_active)
    },
    fields: [
      { name: "name", label: "Name", maxlength: 120, required: true },
      { name: "price", label: "Price (€)", type: "number", min: 0.01, step: 0.01, required: true },
      { name: "category_id", label: "Category", from: "categories", required: true },
      { name: "image_url", label: "Image URL", maxlength: 255, nullable: true },
      { name: "description", label: "Description", type: "textarea", nullable: true },
      { name: "is_active", label: "Visible in the shop", type: "checkbox", checked: true }
    ]
  },
  variants: {
    title: "Variants", one: "variant", path: "/variants",
    label: v => `${adminLabel("products", v.product_id)} · ${v.size} · ${v.color}`,
    columns: {
      Product: v => adminLabel("products", v.product_id), Size: v => v.size, Colour: v => v.color, SKU: v => v.sku, Stock: v => v.stock
    },
    fields: [
      { name: "product_id", label: "Product", from: "products", required: true },
      { name: "size", label: "Size", maxlength: 20, required: true },
      { name: "color", label: "Colour", maxlength: 30, required: true },
      { name: "sku", label: "SKU", maxlength: 40, required: true },
      { name: "stock", label: "Stock", type: "number", min: 0, step: 1, required: true }
    ]
  },
  categories: {
    title: "Categories", one: "category", path: "/categories",
    label: c => c.name,
    columns: { Category: c => c.name, Slug: c => c.slug, Description: c => c.description, Products: c => c.product_count },
    fields: [
      { name: "name", label: "Name", maxlength: 60, required: true },
      { name: "slug", label: "Slug (empty = made from the name)", maxlength: 60 },
      { name: "description", label: "Description", type: "textarea", nullable: true }
    ]
  },
  users: {
    title: "Users", one: "user", path: "/users",
    label: u => `${u.first_name} ${u.last_name}`,
    columns: { Name: u => `${u.first_name} ${u.last_name}`, Email: u => u.email, Phone: u => u.phone, Role: u => u.role, Since: u => day(u.created_at) },
    fields: [
      { name: "first_name", label: "First name", maxlength: 50, required: true },
      { name: "last_name", label: "Last name", maxlength: 50, required: true },
      { name: "email", label: "Email", type: "email", maxlength: 100, required: true },
      { name: "phone", label: "Phone", maxlength: 30, nullable: true },
      { name: "role", label: "Role", options: ["customer", "admin"], required: true },
      { name: "password", label: "Password (8+ characters, empty = keep)", type: "password", minlength: 8, required: "create" }
    ]
  },
  addresses: {
    title: "Addresses", one: "address", path: "/addresses",
    label: a => `${adminLabel("users", a.user_id)}: ${a.street}, ${a.city}`,
    columns: {
      Customer: a => adminLabel("users", a.user_id), Street: a => a.street, City: a => `${a.postal_code} ${a.city}`,
      Country: a => a.country, Default: a => yesNo(a.is_default)
    },
    fields: [
      { name: "user_id", label: "Customer", from: "users", required: true },
      { name: "street", label: "Street and number", maxlength: 150, required: true },
      { name: "city", label: "City", maxlength: 80, required: true },
      { name: "postal_code", label: "Postal code", maxlength: 20, required: true },
      { name: "country", label: "Country", maxlength: 80, required: true },
      { name: "is_default", label: "Default address", type: "checkbox" }
    ]
  },
  cart_items: {
    title: "Bags", one: "bag item", path: "/cart-items",
    label: i => `#${i.id}`,
    columns: { Customer: i => adminLabel("users", i.user_id), Piece: i => adminLabel("variants", i.variant_id), Quantity: i => i.quantity },
    fields: [
      { name: "user_id", label: "Customer", from: "users", required: true, createOnly: true },
      { name: "variant_id", label: "Piece", from: "variants", required: true, createOnly: true },
      { name: "quantity", label: "Quantity", type: "number", min: 1, step: 1, required: true }
    ]
  },
  wishlist_items: {
    title: "Wishlists", one: "wishlist item", path: "/wishlist-items",
    label: i => `#${i.id}`,
    columns: { Customer: i => adminLabel("users", i.user_id), Product: i => adminLabel("products", i.product_id), Added: i => day(i.added_at) },
    fields: [
      { name: "user_id", label: "Customer", from: "users", required: true, createOnly: true },
      { name: "product_id", label: "Product", from: "products", required: true }
    ]
  },
  reviews: {
    title: "Reviews", one: "review", path: "/reviews",
    label: r => `#${r.id}`,
    columns: {
      Customer: r => adminLabel("users", r.user_id), Product: r => adminLabel("products", r.product_id),
      Rating: r => `${r.rating} / 5`, Comment: r => r.comment
    },
    fields: [
      { name: "user_id", label: "Customer", from: "users", required: true, createOnly: true },
      { name: "product_id", label: "Product", from: "products", required: true, createOnly: true },
      { name: "rating", label: "Rating (1 to 5)", type: "number", min: 1, max: 5, step: 1, required: true },
      { name: "comment", label: "Comment", type: "textarea", maxlength: 2000 }
    ]
  }
};

// Loads every list once (the foreign keys in one table need the names from another), then draws the page.
async function renderDashboard() {
  if (!Auth.isAdmin()) return;
  try {
    const names = Object.keys(ENTITIES);
    const lists = await Promise.all(names.map(name => api("GET", ENTITIES[name].path)));
    names.forEach((name, i) => (ADMIN.rows[name] = lists[i]));
  } catch (err) {
    return toast(err.message);
  }
  const { orders, users, variants } = ADMIN.rows;
  const revenue = orders.filter(o => o.status !== "cancelled").reduce((sum, o) => sum + Number(o.total), 0);
  document.getElementById("statRevenue").textContent = euro(revenue);
  document.getElementById("statOrders").textContent = orders.length;
  document.getElementById("statCustomers").textContent = users.filter(u => u.role === "customer").length;
  document.getElementById("statLowStock").textContent = variants.filter(v => Number(v.stock) <= 2).length;
  renderEntity(ADMIN.entity);
}

// Tabs, "New ..." button and table of one entity.
function renderEntity(name) {
  ADMIN.entity = name;
  const entity = ENTITIES[name];
  const rows = ADMIN.rows[name];
  const columns = Object.entries(entity.columns);

  document.getElementById("adminTabs").innerHTML = Object.entries(ENTITIES).map(([key, e]) =>
    `<li class="nav-item"><button type="button" class="nav-link ${key === name ? "active" : ""}" data-admin-tab="${key}">${e.title}</button></li>`).join("");
  document.getElementById("adminNew").textContent = `New ${entity.one}`;
  document.getElementById("adminNote").textContent = entity.note || "";
  document.getElementById("adminHead").innerHTML =
    `<tr>${columns.map(([title]) => `<th>${title}</th>`).join("")}<th class="text-end">Actions</th></tr>`;
  document.getElementById("adminRows").innerHTML = rows.length ? rows.map(row => `
    <tr>${columns.map(([, value]) => `<td>${esc(value(row))}</td>`).join("")}
      <td class="text-end text-nowrap">
        <button type="button" class="btn btn-outline-dark btn-sm" data-admin-edit="${row.id}" aria-label="Edit"><i class="bi bi-pencil"></i></button>
        <button type="button" class="btn btn-outline-dark btn-sm" data-admin-delete="${row.id}" aria-label="Delete"><i class="bi bi-trash"></i></button>
      </td></tr>`).join("") : `<tr><td colspan="${columns.length + 1}" class="text-muted">Nothing here yet.</td></tr>`;
}

// One form input, filled with the value of the row that is being edited (row is null for a new one).
function adminInput(field, row) {
  const id = `af-${field.name}`;
  const value = row ? row[field.name] ?? "" : "";
  const required = field.required === true || (field.required === "create" && !row) ? "required" : "";
  const attributes = `id="${id}" name="${field.name}" ${required} ${field.createOnly && row ? "disabled" : ""}`;
  const limits = ["min", "max", "step", "minlength", "maxlength"].filter(k => field[k] !== undefined).map(k => `${k}="${field[k]}"`).join(" ");

  if (field.type === "checkbox") {
    const checked = row ? Number(value) === 1 : field.checked;
    return `<div class="col-12"><div class="form-check">
      <input type="checkbox" class="form-check-input" ${attributes} ${checked ? "checked" : ""}>
      <label class="form-check-label small" for="${id}">${field.label}</label></div></div>`;
  }

  let input;
  if (field.from || field.options) {
    const options = field.from
      ? ADMIN.rows[field.from].map(r => [r.id, ENTITIES[field.from].label(r)])
      : field.options.map(o => [o, statusLabel(o)]);
    input = `<select class="form-select" ${attributes}><option value="">${required ? "Choose…" : "None"}</option>${options.map(([v, text]) =>
      `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(text)}</option>`).join("")}</select>`;
  } else if (field.type === "textarea") {
    input = `<textarea class="form-control" rows="3" ${attributes} ${limits}>${esc(value)}</textarea>`;
  } else {
    input = `<input type="${field.type || "text"}" class="form-control" ${attributes} ${limits} value="${esc(value)}"
      ${field.type === "password" ? 'autocomplete="new-password"' : ""}>`;
  }
  return `<div class="${field.type === "textarea" ? "col-12" : "col-md-6"}"><label class="form-label" for="${id}">${field.label}</label>${input}</div>`;
}

function openEntityForm(id) {
  const entity = ENTITIES[ADMIN.entity];
  const row = id ? adminFind(ADMIN.entity, id) : null;
  const form = document.getElementById("entityForm");
  ADMIN.editing = row ? row.id : null;
  form.classList.remove("was-validated");
  showFormError(form, "");
  document.getElementById("entityModalLabel").textContent = `${row ? "Edit" : "New"} ${entity.one}`;
  document.getElementById("entityFields").innerHTML =
    entity.fields.filter(f => !f.editOnly || row).map(f => adminInput(f, row)).join("");
  bootstrap.Modal.getOrCreateInstance(document.getElementById("entityModal")).show();
}

// POST for a new row, PUT for an existing one. Errors (400, 403, 409) are shown in the form by the submit handler.
async function saveEntity(form) {
  const entity = ENTITIES[ADMIN.entity];
  const id = ADMIN.editing;
  const values = formValues(form);
  const data = {};
  entity.fields.forEach(field => {
    if (!(field.name in values) || (field.createOnly && id)) return;
    if (values[field.name] !== "") data[field.name] = values[field.name];
    else if (field.nullable) data[field.name] = null;
    else if (field.type === "textarea") data[field.name] = "";
  });

  await api(id ? "PUT" : "POST", id ? `${entity.path}/${id}` : entity.path, data);
  bootstrap.Modal.getInstance(document.getElementById("entityModal")).hide();
  toast(`The ${entity.one} is saved.`);
  await refreshAfterAdminChange();
}

async function deleteEntity(id) {
  const entity = ENTITIES[ADMIN.entity];
  if (!confirm(`Delete this ${entity.one}?`)) return;
  try {
    await api("DELETE", `${entity.path}/${id}`);
    toast(`The ${entity.one} is deleted.`);
    await refreshAfterAdminChange();
  } catch (err) {
    toast(err.message); // e.g. 409: "This category still has products. Move or delete them first."
  }
}

// The shop pages use the same products and categories, and the admin may have changed their own bag.
async function refreshAfterAdminChange() {
  await Promise.all([loadCatalogue(), refreshCartCount(), renderDashboard()]);
}

// Called by the click listener in app.js (event delegation). Returns true if the click was handled here.
function adminClick(target) {
  const tab = target.closest("[data-admin-tab]");
  const edit = target.closest("[data-admin-edit]");
  const remove = target.closest("[data-admin-delete]");
  if (tab) renderEntity(tab.dataset.adminTab);
  else if (edit) openEntityForm(edit.dataset.adminEdit);
  else if (remove) deleteEntity(remove.dataset.adminDelete);
  else if (target.closest("#adminNew")) openEntityForm(null);
  else return false;
  return true;
}
