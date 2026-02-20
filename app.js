// --- CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyAw9j1xBAOBPKA22nxvJwdL1G5eqUAClQA",
  authDomain: "quickstock-7bd92.firebaseapp.com",
  projectId: "quickstock-7bd92",
  storageBucket: "quickstock-7bd92.firebasestorage.app",
  messagingSenderId: "259922847395",
  appId: "1:259922847395:web:b7878b6b750c4a8a9d0116"
};

// 2. INITIALIZE
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();
const myPhoneNumber = "639000000000"; // REPLACE WITH YOUR NUMBER

// 3. AUTHENTICATION FLOW
function login() {
    auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
}
function logout() {
    auth.signOut().then(() => location.reload());
}

auth.onAuthStateChanged(user => {
    if (user) {
        document.getElementById('login-btn').classList.add('hidden');
        document.getElementById('user-pic').classList.remove('hidden');
        document.getElementById('user-pic').src = user.photoURL;
        document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'block');
    }
    loadInventory();
});

// 4. LOAD & CALCULATE INVENTORY
async function loadInventory() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const list = document.getElementById('inventory-list');
    let totalShopValue = 0;
    
    const snapshot = await db.collection("products").get();
    list.innerHTML = "";

    snapshot.forEach(doc => {
        const item = doc.data();
        const price = parseFloat(item.price || 0);
        const stock = parseInt(item.currentStock || 0);
        
        totalShopValue += (price * stock);

        if (item.name.toLowerCase().includes(searchTerm)) {
            const isAdmin = auth.currentUser && item.ownerEmail === auth.currentUser.email;
            
            // UI Indicators for Low Stock
            const isLow = stock <= 3;
            const cardStyle = isLow ? 'border: 1px solid #ee4d2d;' : 'border: 1px solid #eee;';
            const badge = isLow ? '<span class="badge bg-danger position-absolute top-0 end-0 m-2">LOW STOCK</span>' : '';

            list.innerHTML += `
                <div class="col-6 col-md-4 col-lg-3">
                    <div class="card product-card shadow-sm h-100 p-2" style="${cardStyle}">
                        ${badge}
                        <div class="bg-light text-center py-3 mb-2 rounded" style="font-size: 2rem;">📦</div>
                        <div class="card-body p-1">
                            <div class="price-tag">₱${price.toLocaleString()}</div>
                            <h6 class="text-truncate mb-1" style="font-size: 0.85rem;">${item.name}</h6>
                            <p class="mb-2 ${isLow ? 'text-danger fw-bold' : 'text-muted'}" style="font-size: 0.75rem;">
                                ${stock} items left
                            </p>
                            
                            <button class="btn btn-shopee btn-sm w-100" onclick="buyNow('${item.name}', ${price})">
                                Buy Now
                            </button>

                            ${isAdmin ? `
                            <div class="d-flex gap-1 mt-2 pt-2 border-top">
                                <button class="btn btn-light btn-sm flex-grow-1" onclick="updateStock('${doc.id}', -1)">Sell</button>
                                <button class="btn btn-light btn-sm flex-grow-1" onclick="updateStock('${doc.id}', 1)">Refill</button>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </div>`;
        }
    });

    if(document.getElementById('total-value-display')) {
        document.getElementById('total-value-display').innerText = `₱${totalShopValue.toLocaleString()}`;
    }
}

// 5. ACTIONS
function buyNow(name, price) {
    const msg = `Hi! I want to buy ${name} (₱${price}). Is it available?`;
    window.open(`https://wa.me/${myPhoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
}

async function updateStock(id, change) {
    const ref = db.collection("products").doc(id);
    const doc = await ref.get();
    const newStock = doc.data().currentStock + change;
    if (newStock < 0) return alert("Sold out!");

    await ref.update({ currentStock: newStock });
    
    // Log Sales
    if (change < 0) {
        await db.collection("logs").add({
            item: doc.data().name,
            type: "SALE",
            amount: doc.data().price,
            time: firebase.firestore.FieldValue.serverTimestamp()
        });
    }
    loadInventory();
}

async function saveNewItem() {
    const name = document.getElementById('new-name').value;
    const price = document.getElementById('new-price').value;
    const stock = parseInt(document.getElementById('new-stock').value);

    if (!name || !price) return alert("Name and Price required!");

    await db.collection("products").add({
        name: name,
        price: price,
        currentStock: stock,
        ownerEmail: auth.currentUser.email
    });

    bootstrap.Modal.getInstance(document.getElementById('addModal')).hide();
    loadInventory();
}