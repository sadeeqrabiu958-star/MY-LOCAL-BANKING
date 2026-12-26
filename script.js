// =================================
// MY LOCAL BANKING
// DATABASE CONNECTION
// =================================

const DB_NAME = "MyLocalBankingDB";
const DB_VERSION = 1;

let db;

function openDatabase() {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function(event) {

            const database = event.target.result;

            if (!database.objectStoreNames.contains("customers")) {
                database.createObjectStore("customers", {
                    keyPath: "id",
                    autoIncrement: true
                });
            }

            if (!database.objectStoreNames.contains("transactions")) {
                database.createObjectStore("transactions", {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = function(event) {
            resolve(event.target.result);
        };

        request.onerror = function() {
            reject(request.error);
        };
    });
}


// =================================
// DATABASE HELPERS
// =================================

function getAllRecords(storeName) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readonly");
        const store = transaction.objectStore(storeName);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);

    });
}


function saveRecord(storeName, record) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");
        const store = transaction.objectStore(storeName);
        const request = store.put(record);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);

    });
}


function addRecord(storeName, record) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");
        const store = transaction.objectStore(storeName);
        const request = store.add(record);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);

    });
}


// =================================
// MONEY CALCULATION
// =================================

function formatMoney(amount) {

    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN"
    }).format(amount);

}


async function calculateBalance(customerId) {

    const transactions = await getAllRecords("transactions");

    return transactions
        .filter(item => item.customerId === customerId)
        .reduce((balance, item) => {

            if (item.type === "deposit") {
                return balance + item.amount;
            }

            return balance - item.amount;

        }, 0);
}


// =================================
// ADD CUSTOMER
// =================================

async function addCustomer() {

    const name = prompt("Enter customer name:");

    if (name === null || !name.trim()) {
        alert("Customer name is required.");
        return;
    }

    const phone = prompt("Enter customer phone number:");

    if (phone === null || !phone.trim()) {
        alert("Phone number is required.");
        return;
    }

    await addRecord("customers", {
        name: name.trim(),
        phone: phone.trim(),
        active: true,
        createdAt: new Date().toISOString()
    });

    alert("Customer added successfully!");

    await updateDashboard();
}


// =================================
// DEPOSIT AND WITHDRAWAL
// =================================

async function makeTransaction(customer, type) {

    const amountText = prompt("Enter amount:");

    if (amountText === null) return;

    const amount = Number(amountText.replace(/,/g, ""));

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Please enter a valid amount.");
        return;
    }

    const method = prompt("Payment method: Cash or Transfer");

    if (method === null) return;

    const paymentMethod = method.trim().toLowerCase();

    if (!["cash", "transfer"].includes(paymentMethod)) {
        alert("Choose Cash or Transfer only.");
        return;
    }

    const description = prompt("Enter description (optional):");

    if (description === null) return;

    const balance = await calculateBalance(customer.id);

    if (type === "withdrawal" && amount > balance) {
        alert("Insufficient customer balance.");
        return;
    }

    await addRecord("transactions", {

        customerId: customer.id,

        type: type,

        amount: amount,

        method: paymentMethod,

        description: description.trim(),

        date: new Date().toISOString()

    });

    alert("Transaction recorded successfully!");

    await updateDashboard();
}


// =================================
// DISPLAY CUSTOMERS
// =================================

async function displayCustomers() {

    const customers = await getAllRecords("customers");

    const activeCustomers = customers.filter(
        customer => customer.active
    );

    const container = document.getElementById("customerList");

    container.innerHTML = "<h2>Customers</h2>";

    if (activeCustomers.length === 0) {

        container.innerHTML += "<p>No customers registered yet.</p>";

        return;
    }

    for (const customer of activeCustomers) {

        const card = document.createElement("div");

card.className = "customer-item";

const name = document.createElement("h3");
name.textContent = customer.name;
        name.style.cursor = "pointer";
name.onclick = () => openCustomerAccount(customer.id);

const phone = document.createElement("p");
phone.textContent = "Phone: " + customer.phone;

const openBtn = document.createElement("button");
openBtn.textContent = "Open Account";

openBtn.onclick = () => openCustomerAccount(customer.id);

card.append(
    name,
    phone,
    openBtn
);

container.appendChild(card);
    }
}


// ==============================
// OPEN CUSTOMER ACCOUNT
// ==============================

async function openCustomerAccount(customerId) {

    const customers = await getAllRecords("customers");

    const customer = customers.find(
        customer => customer.id === customerId && customer.active
    );

    if (!customer) {
        return;
    }

    const balance = await calculateBalance(customerId);

    const container = document.getElementById("customerList");

    container.innerHTML = "<h2>Customer Account</h2>";

    const name = document.createElement("h3");
    name.textContent = customer.name;

    const phone = document.createElement("p");
    phone.textContent = "Phone: " + customer.phone;

    const money = document.createElement("p");
    money.textContent = "Current Balance: " + formatMoney(balance);

    const depositBtn = document.createElement("button");
    depositBtn.textContent = "Deposit";
    depositBtn.onclick = () => makeTransaction(customer, "deposit");

    const withdrawBtn = document.createElement("button");
    withdrawBtn.textContent = "Withdraw";
    withdrawBtn.onclick = () => makeTransaction(customer, "withdrawal");

    const backBtn = document.createElement("button");
    backBtn.textContent = "Back to Customers";
    backBtn.onclick = () => displayCustomers();

    container.append(
        name,
        phone,
        money,
        depositBtn,
        withdrawBtn,
        backBtn
    );
}


// =================================
// DELETE CUSTOMER
// =================================

async function deleteCustomer() {

    const customers = await getAllRecords("customers");

    const activeCustomers = customers.filter(
        customer => customer.active
    );

    if (activeCustomers.length === 0) {
        alert("No customers available.");
        return;
    }

    const customerList = activeCustomers
        .map((customer, index) =>
            `${index + 1}. ${customer.name} - ${customer.phone}`
        )
        .join("\n");

    const choice = prompt(
        "Enter customer number to delete:\n\n" + customerList
    );

    if (choice === null) return;

    const index = Number(choice) - 1;

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= activeCustomers.length
    ) {
        alert("Invalid customer selection.");
        return;
    }

    const customer = activeCustomers[index];

    const balance = await calculateBalance(customer.id);

    if (balance !== 0) {
        alert("Customer still has a balance. Clear the balance before deleting.");
        return;
    }

    if (!confirm("Delete " + customer.name + "?")) return;

    customer.active = false;

    await saveRecord("customers", customer);

    alert("Customer deleted. Transaction history has been preserved.");

    await updateDashboard();
}


// =================================
// GENERAL TRANSACTION HISTORY
// =================================

async function displayTransactions() {

    const transactions = await getAllRecords("transactions");

    const customers = await getAllRecords("customers");

    const container = document.getElementById("transactionHistory");

    container.innerHTML = "<h2>General Customer Transactions</h2>";

    if (transactions.length === 0) {

        container.innerHTML += "<p>No transactions recorded yet.</p>";

        return;
    }

    transactions.sort((a, b) =>
        new Date(b.date) - new Date(a.date)
    );

    for (const item of transactions) {

        const customer = customers.find(
            person => person.id === item.customerId
        );

        const record = document.createElement("div");

        record.className = "transaction-item";

        const name = document.createElement("p");
        name.textContent = "Customer: " + (customer ? customer.name : "Unknown");

        const type = document.createElement("p");
        type.textContent = "Type: " + item.type.toUpperCase();

        const amount = document.createElement("p");
        amount.textContent = "Amount: " + formatMoney(item.amount);

        const method = document.createElement("p");
        method.textContent = "Method: " + item.method.toUpperCase();

        const description = document.createElement("p");
        description.textContent = "Description: " + (item.description || "-");

        const date = document.createElement("p");
        date.textContent = "Date: " + new Date(item.date).toLocaleString();

        record.append(name, type, amount, method, description, date);

        container.appendChild(record);
    }
}


// =================================
// UPDATE DASHBOARD
// =================================

async function updateDashboard(customerId = null) {

    const customers = await getAllRecords("customers");

    const activeCustomers = customers.filter(
        customer => customer.active
    );

    let totalMoney = 0;

    for (const customer of customers) {
        totalMoney += await calculateBalance(customer.id);
    }

    document.getElementById("totalCustomers").textContent =
        activeCustomers.length;

    document.getElementById("totalMoney").textContent =
        formatMoney(totalMoney);

    if (customerId !== null) {
    await openCustomerAccount(customerId);
} else {
    await displayCustomers();
}

    await displayTransactions();
}


// =================================
// BUTTON CONNECTIONS
// =================================

document.getElementById("addCustomerBtn").onclick = addCustomer;

document.getElementById("deleteCustomerBtn").onclick = deleteCustomer;

document.getElementById("transactionsBtn").onclick = () => {

    document.getElementById("transactionHistory").scrollIntoView({
        behavior: "smooth"
    });

};


// =================================
// START APP
// =================================

async function startApp() {

    try {

        db = await openDatabase();

        await updateDashboard();

        console.log("MY LOCAL BANKING is ready.");

    } catch (error) {

        console.error("Database error:", error);

        alert("Unable to open local database.");

    }
}

startApp();
// REGISTER SERVICE WORKER

if ("serviceWorker" in navigator) {

    window.addEventListener("load", () => {

        navigator.serviceWorker.register("./service-worker.js")
            .then(() => {
                console.log("Offline support is ready.");
            })
            .catch(error => {
                console.error("Service Worker error:", error);
            });

    });

}
