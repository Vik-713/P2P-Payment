
// //----------------------------------------------------------------------------------------------------------------------------------
// //----------------------------------------------------------------------------------------------------------------------------------
// // for display transaction, make transactions happen and also display the credits
// //----------------------------------------------------------------------------------------------------------------------------------
// //----------------------------------------------------------------------------------------------------------------------------------

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getDatabase, ref, set, get, update, push, query, orderByChild, equalTo, limitToLast } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyC3gu_fRm9HcbonEps3PgL3pbroge-TwNA",
    authDomain: "p2p-payment-system-viketh.firebaseapp.com",
    databaseURL: "https://p2p-payment-system-viketh-default-rtdb.firebaseio.com",
    projectId: "p2p-payment-system-viketh",
    storageBucket: "p2p-payment-system-viketh.firebasestorage.app",
    messagingSenderId: "282705991485",
    appId: "1:282705991485:web:6d94650e5b189854279754",
    measurementId: "G-6C3196W133"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

console.log('Firebase initialized:', app.name);

// Load user data
async function loadUserData(userId) {
    console.log('Attempting to load user data for UID:', userId);
    const userRef = ref(database, `users/${userId}`);
    try {
        const snapshot = await get(userRef);
        console.log('Snapshot exists:', snapshot.exists(), 'Data:', snapshot.val());
        if (!snapshot.exists()) {
            console.error('User data not found at path:', `users/${userId}`, 'UID:', userId);
            return;
        }
        const userData = snapshot.val();
        console.log('User data retrieved:', userData);
        const userNameElement = document.getElementById('userName');
        const accountNumberElement = document.getElementById('accountNumber');
        const accountBalanceElement = document.getElementById('accountBalance');
        const userCreditsElement = document.getElementById('userCredits');
        if (userNameElement) userNameElement.innerText = userData.fullName || 'User';
        if (accountNumberElement) accountNumberElement.innerText = userData.accountNumber || 'N/A';
        if (accountBalanceElement) accountBalanceElement.innerText = `$${userData.balance.toFixed(2)}`;
        if (userCreditsElement) userCreditsElement.innerText = userData.credits || 0;
        if (document.getElementById('senderName') && document.getElementById('senderAccount')) {
            document.getElementById('senderName').innerText = userData.fullName || 'User';
            document.getElementById('senderAccount').innerText = userData.accountNumber || 'N/A';
        }
        // Update credits and redeem button
        if (userCreditsElement) {
            await updateCredits(userId);
            const redeemButton = document.getElementById('redeemButton');
            if (redeemButton) {
                redeemButton.disabled = (userData.credits || 0) < 10000;
            }
        }
    } catch (err) {
        console.error('Error loading user data:', err.message);
    }
}

// Load balance
async function loadBalance(userId) {
    console.log('Attempting to load balance for UID:', userId);
    const userRef = ref(database, `users/${userId}`);
    try {
        const snapshot = await get(userRef);
        if (!snapshot.exists()) {
            console.error('No balance data found at path:', `users/${userId}`, 'UID:', userId);
            return;
        }
        const userData = snapshot.val();
        const accountBalanceElement = document.getElementById('accountBalance');
        if (accountBalanceElement) {
            accountBalanceElement.innerText = `$${userData.balance.toFixed(2)}`;
        }
    } catch (err) {
        console.error('Error loading balance:', err.message);
    }
}

// Load transaction history with pagination
async function loadTransactionHistory(userId, startAt = 0, limit = 10) {
    console.log('Attempting to load transaction history for UID:', userId, 'Start at:', startAt);
    const transactionsRef = ref(database, 'payments');
    const transactionsQuery = query(
        transactionsRef,
        orderByChild('fromUserId'),
        equalTo(userId),
        limitToLast(limit + startAt)
    );
    try {
        const snapshot = await get(transactionsQuery);
        const transactions = [];
        snapshot.forEach(childSnapshot => {
            transactions.push({ id: childSnapshot.key, ...childSnapshot.val() });
        });
        const paginatedTransactions = transactions.slice(Math.max(transactions.length - limit, 0));
        console.log('Transactions retrieved:', paginatedTransactions);
        return paginatedTransactions.reverse(); // Newest first
    } catch (err) {
        console.error('Error loading transactions:', err.message);
        return [];
    }
}

// Count total transactions
async function countTotalTransactions(userId) {
    console.log('Counting total transactions for UID:', userId);
    const transactionsRef = ref(database, 'payments');
    const transactionsQuery = query(
        transactionsRef,
        orderByChild('fromUserId'),
        equalTo(userId)
    );
    try {
        const snapshot = await get(transactionsQuery);
        const count = snapshot.exists() ? snapshot.size : 0;
        console.log('Total transactions:', count);
        return count;
    } catch (err) {
        console.error('Error counting transactions:', err.message);
        return 0;
    }
}

// Update credits based on transaction count
async function updateCredits(userId) {
    console.log('Updating credits for UID:', userId);
    try {
        const transactionCount = await countTotalTransactions(userId);
        const credits = Math.floor(transactionCount / 20) * 100; // 100 credits per 20 transactions
        const userRef = ref(database, `users/${userId}`);
        await update(userRef, { credits });
        const userCreditsElement = document.getElementById('userCredits');
        if (userCreditsElement) {
            userCreditsElement.innerText = credits;
            const redeemButton = document.getElementById('redeemButton');
            if (redeemButton) {
                redeemButton.disabled = credits < 10000;
            }
        }
        console.log('Credits updated:', credits);
    } catch (err) {
        console.error('Error updating credits:', err.message);
    }
}

// Display transactions
async function displayTransactions(userId, append = false, startAt = 0) {
    const transactionTableBody = document.getElementById('transactionTableBody');
    if (!transactionTableBody) return;

    const limit = 10;
    const transactions = await loadTransactionHistory(userId, startAt, limit);
    if (!append) {
        transactionTableBody.innerHTML = '';
    }

    if (transactions.length === 0) {
        transactionTableBody.innerHTML = '<tr><td colspan="5">No transactions found.</td></tr>';
        return;
    }

    transactions.forEach(transaction => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${new Date(transaction.timestamp).toLocaleDateString()}</td>
            <td>${transaction.toAccountNumber || 'Unknown'}</td>
            <td>$${transaction.amount.toFixed(2)}</td>
            <td>${transaction.channel || '-'}</td>
            <td>${transaction.description || '-'}</td>
        `;
        transactionTableBody.appendChild(row);
    });

    // Update transaction count
    const transactionCount = await countTotalTransactions(userId);
    const transactionCountElement = document.getElementById('transactionCount');
    if (transactionCountElement) {
        transactionCountElement.innerText = transactionCount;
    }

    // Handle Load More button
    const loadMoreButton = document.getElementById('loadMoreButton');
    if (loadMoreButton) {
        loadMoreButton.style.display = transactions.length < limit ? 'none' : 'block';
        loadMoreButton.onclick = () => displayTransactions(userId, true, startAt + limit);
    }
}

// Handle authentication state
onAuthStateChanged(auth, async (user) => {
    console.log('Auth state changed:', user ? user.uid : 'No user');
    if (user) {
        await loadUserData(user.uid);
        await loadBalance(user.uid);
        if (document.getElementById('transactionTableBody')) {
            await displayTransactions(user.uid);
        }
        if (window.location.pathname.includes('auth.html') || window.location.pathname.includes('signup.html') || window.location.pathname.includes('login.html')) {
            window.location.href = 'dashboard.html';
        }
    } else {
        if (!window.location.pathname.includes('auth.html') && !window.location.pathname.includes('signup.html') && !window.location.pathname.includes('login.html')) {
            window.location.href = 'auth.html';
        }
    }
});

// Login functionality
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email')?.value;
    const password = document.getElementById('password')?.value;
    const loginResult = document.getElementById('loginResult');
    if (!email || !password) {
        loginResult.innerText = 'Please fill in all fields.';
        loginResult.classList.remove('success');
        loginResult.classList.add('error');
        return;
    }
    try {
        await signInWithEmailAndPassword(auth, email, password);
        loginResult.innerText = 'Login successful! Redirecting...';
        loginResult.classList.remove('error');
        loginResult.classList.add('success');
        setTimeout(() => window.location.href = 'dashboard.html', 1000);
    } catch (err) {
        console.error('Login error:', err.message);
        loginResult.innerText = `Error: ${err.message}`;
        loginResult.classList.remove('success');
        loginResult.classList.add('error');
    }
});

// Signup functionality
document.getElementById('signupForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('fullName')?.value;
    const email = document.getElementById('email')?.value;
    const password = document.getElementById('password')?.value;
    const confirmPassword = document.getElementById('confirmPassword')?.value;
    const signupResult = document.getElementById('signupResult');
    if (!fullName || !email || !password || !confirmPassword) {
        signupResult.innerText = 'Please fill in all fields.';
        signupResult.classList.remove('success');
        signupResult.classList.add('error');
        return;
    }
    if (password !== confirmPassword) {
        signupResult.innerText = 'Passwords do not match.';
        signupResult.classList.remove('success');
        signupResult.classList.add('error');
        return;
    }
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        const accountNumber = `ACC${Math.floor(1000000000 + Math.random() * 9000000000)}`;
        await set(ref(database, `users/${user.uid}`), {
            fullName,
            email,
            accountNumber,
            balance: 0,
            credits: 0
        });
        signupResult.innerText = 'Account created successfully! Redirecting...';
        signupResult.classList.remove('error');
        signupResult.classList.add('success');
        setTimeout(() => window.location.href = 'dashboard.html', 1000);
    } catch (err) {
        console.error('Signup error:', err.message);
        signupResult.innerText = `Error: ${err.message}`;
        signupResult.classList.remove('success');
        signupResult.classList.add('error');
    }
});

// Payment functionality
document.getElementById('paymentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const recipientName = document.getElementById('recipientName')?.value;
    const recipientAccount = document.getElementById('recipientAccount')?.value;
    const amount = parseFloat(document.getElementById('amount')?.value);
    const channel = document.getElementById('channel')?.value;
    const description = document.getElementById('description')?.value;
    const paymentResult = document.getElementById('paymentResult');
    if (!recipientName || !recipientAccount || !amount || !channel) {
        paymentResult.innerText = 'Please fill in all required fields.';
        paymentResult.classList.remove('success');
        paymentResult.classList.add('error');
        return;
    }
    if (amount <= 0) {
        paymentResult.innerText = 'Amount must be greater than zero.';
        paymentResult.classList.remove('success');
        paymentResult.classList.add('error');
        return;
    }
    try {
        const user = auth.currentUser;
        if (!user) {
            paymentResult.innerText = 'User not authenticated.';
            paymentResult.classList.remove('success');
            paymentResult.classList.add('error');
            return;
        }
        const fromUserId = user.uid;
        const userRef = ref(database, `users/${fromUserId}`);
        const userSnapshot = await get(userRef);
        if (!userSnapshot.exists()) {
            paymentResult.innerText = 'User data not found.';
            paymentResult.classList.remove('success');
            paymentResult.classList.add('error');
            return;
        }
        const senderData = userSnapshot.val();
        if (senderData.balance < amount) {
            paymentResult.innerText = 'Insufficient balance.';
            paymentResult.classList.remove('success');
            paymentResult.classList.add('error');
            return;
        }

        // Find recipient
        let recipientId = null;
        const usersRef = ref(database, 'users');
        const usersSnapshot = await get(usersRef);
        usersSnapshot.forEach(childSnapshot => {
            const data = childSnapshot.val();
            if (data.fullName.toLowerCase() === recipientName.toLowerCase() && data.accountNumber === recipientAccount) {
                recipientId = childSnapshot.key;
            }
        });
        if (!recipientId) {
            throw new Error('Recipient not found or name does not match account number.');
        }

        const recipientData = (await get(ref(database, `users/${recipientId}`))).val();
        if (!recipientData) {
            throw new Error('Recipient data unavailable.');
        }

        // Prevent self-transfer
        if (fromUserId === recipientId) {
            throw new Error('Cannot send payment to your own account.');
        }

        // Perform atomic transaction
        const updates = {};
        updates[`users/${fromUserId}/balance`] = senderData.balance - amount;
        updates[`users/${recipientId}/balance`] = (recipientData.balance || 0) + amount;
        await update(ref(database), updates);

        // Store payment record
        const paymentRef = push(ref(database, 'payments'));
        const paymentId = paymentRef.key;
        await set(paymentRef, {
            id: paymentId,
            fromUserId: fromUserId,
            toAccountNumber: recipientAccount,
            toUserId: recipientId,
            amount: amount,
            channel: channel,
            description: description || null,
            userId: fromUserId,
            timestamp: Date.now()
        });

        console.log('Payment database update successful, attempting external API');
        try {
            const response = await fetch('http://localhost:3000/api/payments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    paymentId: paymentId,
                    fromUserId: fromUserId,
                    toAccountNumber: recipientAccount,
                    toUserId: recipientId,
                    amount: amount,
                    channel: channel,
                    description: description || null,
                    timestamp: new Date().toISOString()
                })
            });
            if (!response.ok) {
                console.warn('External API failed, but database update succeeded');
            }
        } catch (apiError) {
            console.warn('External API call failed:', apiError.message);
        }

        paymentResult.innerText = 'Payment successful! Balance updated.';
        paymentResult.classList.remove('error');
        paymentResult.classList.add('success');
        loadBalance(fromUserId);
        document.getElementById('paymentForm').reset();
        // Reload transactions and credits after payment
        if (document.getElementById('transactionTableBody')) {
            await displayTransactions(fromUserId);
        }
        await updateCredits(fromUserId);
    } catch (err) {
        console.error('Payment error:', err.message);
        let errorMessage = err.message;
        if (err.message.includes('Permission denied')) {
            errorMessage = 'Database access denied. Please check Firebase configuration.';
        }
        paymentResult.innerText = `Error: ${errorMessage}`;
        paymentResult.classList.remove('success');
        paymentResult.classList.add('error');
    }
});

// Logout functionality
document.getElementById('logoutButton')?.addEventListener('click', () => {
    signOut(auth).then(() => {
        console.log('Logout successful');
        window.location.href = 'auth.html';
    }).catch((err) => {
        console.error('Logout error:', err.message);
    });
});

//----------------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------------
//---------------------------------------------for login to happen------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------------

// import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
// import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
// import { getDatabase, ref, set, get, update, push, query, orderByChild, equalTo, limitToLast } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// // Firebase configuration
// const firebaseConfig = {
//     apiKey: "AIzaSyC3gu_fRm9HcbonEps3PgL3pbroge-TwNA",
//     authDomain: "p2p-payment-system-viketh.firebaseapp.com",
//     databaseURL: "https://p2p-payment-system-viketh-default-rtdb.firebaseio.com",
//     projectId: "p2p-payment-system-viketh",
//     storageBucket: "p2p-payment-system-viketh.firebasestorage.app",
//     messagingSenderId: "282705991485",
//     appId: "1:282705991485:web:6d94650e5b189854279754",
//     measurementId: "G-6C3196W133"
// };

// // Initialize Firebase
// const app = initializeApp(firebaseConfig);
// const auth = getAuth(app);
// const database = getDatabase(app);

// console.log('Firebase initialized:', app.name);

// // Load user data
// async function loadUserData(userId) {
//     console.log('Attempting to load user data for UID:', userId);
//     const userRef = ref(database, `users/${userId}`);
//     try {
//         const snapshot = await get(userRef);
//         console.log('Snapshot exists:', snapshot.exists(), 'Data:', snapshot.val());
//         if (!snapshot.exists()) {
//             console.error('User data not found at path:', `users/${userId}`, 'UID:', userId);
//             return;
//         }
//         const userData = snapshot.val();
//         console.log('User data retrieved:', userData);
//         const userNameElement = document.getElementById('userName');
//         const accountNumberElement = document.getElementById('accountNumber');
//         const accountBalanceElement = document.getElementById('accountBalance');
//         const userCreditsElement = document.getElementById('userCredits');
//         if (userNameElement) userNameElement.innerText = userData.fullName || 'User';
//         if (accountNumberElement) accountNumberElement.innerText = userData.accountNumber || 'N/A';
//         if (accountBalanceElement) accountBalanceElement.innerText = `$${userData.balance.toFixed(2)}`;
//         if (userCreditsElement) userCreditsElement.innerText = userData.credits || 0;
//         if (document.getElementById('senderName') && document.getElementById('senderAccount')) {
//             document.getElementById('senderName').innerText = userData.fullName || 'User';
//             document.getElementById('senderAccount').innerText = userData.accountNumber || 'N/A';
//         }
//         // Update credits and redeem button
//         if (userCreditsElement) {
//             await updateCredits(userId);
//             const redeemButton = document.getElementById('redeemButton');
//             if (redeemButton) {
//                 redeemButton.disabled = (userData.credits || 0) < 10000;
//             }
//         }
//     } catch (err) {
//         console.error('Error loading user data:', err.message);
//     }
// }

// // Load balance
// async function loadBalance(userId) {
//     console.log('Attempting to load balance for UID:', userId);
//     const userRef = ref(database, `users/${userId}`);
//     try {
//         const snapshot = await get(userRef);
//         if (!snapshot.exists()) {
//             console.error('No balance data found at path:', `users/${userId}`, 'UID:', userId);
//             return;
//         }
//         const userData = snapshot.val();
//         const accountBalanceElement = document.getElementById('accountBalance');
//         if (accountBalanceElement) {
//             accountBalanceElement.innerText = `$${userData.balance.toFixed(2)}`;
//         }
//     } catch (err) {
//         console.error('Error loading balance:', err.message);
//     }
// }

// // Load transaction history with pagination
// async function loadTransactionHistory(userId, startAt = 0, limit = 10) {
//     console.log('Attempting to load transaction history for UID:', userId, 'Start at:', startAt);
//     const transactionsRef = ref(database, 'payments');
//     const transactionsQuery = query(
//         transactionsRef,
//         orderByChild('fromUserId'),
//         equalTo(userId),
//         limitToLast(limit + startAt)
//     );
//     try {
//         const snapshot = await get(transactionsQuery);
//         const transactions = [];
//         snapshot.forEach(childSnapshot => {
//             transactions.push({ id: childSnapshot.key, ...childSnapshot.val() });
//         });
//         const paginatedTransactions = transactions.slice(Math.max(transactions.length - limit, 0));
//         console.log('Transactions retrieved:', paginatedTransactions);
//         return paginatedTransactions.reverse(); // Newest first
//     } catch (err) {
//         console.error('Error loading transactions:', err.message);
//         return [];
//     }
// }

// // Count total transactions
// async function countTotalTransactions(userId) {
//     console.log('Counting total transactions for UID:', userId);
//     const transactionsRef = ref(database, 'payments');
//     const transactionsQuery = query(
//         transactionsRef,
//         orderByChild('fromUserId'),
//         equalTo(userId)
//     );
//     try {
//         const snapshot = await get(transactionsQuery);
//         const count = snapshot.exists() ? snapshot.size : 0;
//         console.log('Total transactions:', count);
//         return count;
//     } catch (err) {
//         console.error('Error counting transactions:', err.message);
//         return 0;
//     }
// }

// // Update credits based on transaction count
// async function updateCredits(userId) {
//     console.log('Updating credits for UID:', userId);
//     try {
//         const transactionCount = await countTotalTransactions(userId);
//         const credits = Math.floor(transactionCount / 20) * 100; // 100 credits per 20 transactions
//         const userRef = ref(database, `users/${userId}`);
//         await update(userRef, { credits });
//         const userCreditsElement = document.getElementById('userCredits');
//         if (userCreditsElement) {
//             userCreditsElement.innerText = credits;
//             const redeemButton = document.getElementById('redeemButton');
//             if (redeemButton) {
//                 redeemButton.disabled = credits < 10000;
//             }
//         }
//         console.log('Credits updated:', credits);
//     } catch (err) {
//         console.error('Error updating credits:', err.message);
//     }
// }

// // Display transactions
// async function displayTransactions(userId, append = false, startAt = 0) {
//     const transactionTableBody = document.getElementById('transactionTableBody');
//     if (!transactionTableBody) return;

//     const limit = 10;
//     const transactions = await loadTransactionHistory(userId, startAt, limit);
//     if (!append) {
//         transactionTableBody.innerHTML = '';
//     }

//     if (transactions.length === 0) {
//         transactionTableBody.innerHTML = '<tr><td colspan="5">No transactions found.</td></tr>';
//         return;
//     }

//     transactions.forEach(transaction => {
//         const row = document.createElement('tr');
//         row.innerHTML = `
//             <td>${new Date(transaction.timestamp).toLocaleDateString()}</td>
//             <td>${transaction.toAccountNumber || 'Unknown'}</td>
//             <td>$${transaction.amount.toFixed(2)}</td>
//             <td>${transaction.channel || '-'}</td>
//             <td>${transaction.description || '-'}</td>
//         `;
//         transactionTableBody.appendChild(row);
//     });

//     // Update transaction count
//     const transactionCount = await countTotalTransactions(userId);
//     const transactionCountElement = document.getElementById('transactionCount');
//     if (transactionCountElement) {
//         transactionCountElement.innerText = transactionCount;
//     }

//     // Handle Load More button
//     const loadMoreButton = document.getElementById('loadMoreButton');
//     if (loadMoreButton) {
//         loadMoreButton.style.display = transactions.length < limit ? 'none' : 'block';
//         loadMoreButton.onclick = () => displayTransactions(userId, true, startAt + limit);
//     }
// }

// // Handle authentication state with delayed redirect
// onAuthStateChanged(auth, async (user) => {
//     console.log('Auth state changed:', user ? user.uid : 'No user');
//     if (user) {
//         await loadUserData(user.uid);
//         await loadBalance(user.uid);
//         if (document.getElementById('transactionTableBody')) {
//             await displayTransactions(user.uid);
//         }
//         // Delay redirect to ensure auth settles
//         if (window.location.pathname.includes('auth.html') || window.location.pathname.includes('signup.html') || window.location.pathname.includes('login.html')) {
//             setTimeout(() => {
//                 window.location.href = 'dashboard.html';
//             }, 500);
//         }
//     } else {
//         if (!window.location.pathname.includes('auth.html') && !window.location.pathname.includes('signup.html') && !window.location.pathname.includes('login.html')) {
//             window.location.href = 'auth.html';
//         }
//     }
// });

// // Login functionality with enhanced error handling
// document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const email = document.getElementById('email')?.value;
//     const password = document.getElementById('password')?.value;
//     const loginResult = document.getElementById('loginResult');
//     if (!email || !password) {
//         loginResult.innerText = 'Please fill in all fields.';
//         loginResult.classList.remove('success');
//         loginResult.classList.add('error');
//         console.error('Login failed: Missing email or password');
//         return;
//     }
//     try {
//         console.log('Attempting login with email:', email);
//         await signInWithEmailAndPassword(auth, email, password);
//         loginResult.innerText = 'Login successful! Redirecting...';
//         loginResult.classList.remove('error');
//         loginResult.classList.add('success');
//         console.log('Login successful, redirecting to dashboard');
//     } catch (err) {
//         console.error('Login error:', err.code, err.message);
//         let errorMessage = err.message;
//         if (err.code === 'auth/invalid-credential') {
//             errorMessage = 'Invalid email or password.';
//         } else if (err.code === 'auth/too-many-requests') {
//             errorMessage = 'Too many attempts. Please try again later.';
//         } else if (err.message.includes('network')) {
//             errorMessage = 'Network error. Please check your connection.';
//         }
//         loginResult.innerText = `Error: ${errorMessage}`;
//         loginResult.classList.remove('success');
//         loginResult.classList.add('error');
//     }
// });

// // Signup functionality
// document.getElementById('signupForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const fullName = document.getElementById('fullName')?.value;
//     const email = document.getElementById('email')?.value;
//     const password = document.getElementById('password')?.value;
//     const confirmPassword = document.getElementById('confirmPassword')?.value;
//     const signupResult = document.getElementById('signupResult');
//     if (!fullName || !email || !password || !confirmPassword) {
//         signupResult.innerText = 'Please fill in all fields.';
//         signupResult.classList.remove('success');
//         signupResult.classList.add('error');
//         return;
//     }
//     if (password !== confirmPassword) {
//         signupResult.innerText = 'Passwords do not match.';
//         signupResult.classList.remove('success');
//         signupResult.classList.add('error');
//         return;
//     }
//     try {
//         const userCredential = await createUserWithEmailAndPassword(auth, email, password);
//         const user = userCredential.user;
//         const accountNumber = `ACC${Math.floor(1000000000 + Math.random() * 9000000000)}`;
//         await set(ref(database, `users/${user.uid}`), {
//             fullName,
//             email,
//             accountNumber,
//             balance: 0,
//             credits: 0
//         });
//         signupResult.innerText = 'Account created successfully! Redirecting...';
//         signupResult.classList.remove('error');
//         signupResult.classList.add('success');
//         setTimeout(() => window.location.href = 'dashboard.html', 1000);
//     } catch (err) {
//         console.error('Signup error:', err.message);
//         signupResult.innerText = `Error: ${err.message}`;
//         signupResult.classList.remove('success');
//         signupResult.classList.add('error');
//     }
// });

// // Payment functionality
// document.getElementById('paymentForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const recipientName = document.getElementById('recipientName')?.value;
//     const recipientAccount = document.getElementById('recipientAccount')?.value;
//     const amount = parseFloat(document.getElementById('amount')?.value);
//     const channel = document.getElementById('channel')?.value;
//     const description = document.getElementById('description')?.value;
//     const paymentResult = document.getElementById('paymentResult');
//     if (!recipientName || !recipientAccount || !amount || !channel) {
//         paymentResult.innerText = 'Please fill in all required fields.';
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//         return;
//     }
//     if (amount <= 0) {
//         paymentResult.innerText = 'Amount must be greater than zero.';
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//         return;
//     }
//     try {
//         const user = auth.currentUser;
//         if (!user) {
//             paymentResult.innerText = 'User not authenticated.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             return;
//         }
//         const fromUserId = user.uid;
//         const userRef = ref(database, `users/${fromUserId}`);
//         const userSnapshot = await get(userRef);
//         if (!userSnapshot.exists()) {
//             paymentResult.innerText = 'User data not found.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             return;
//         }
//         const senderData = userSnapshot.val();
//         if (senderData.balance < amount) {
//             paymentResult.innerText = 'Insufficient balance.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             return;
//         }

//         // Find recipient
//         let recipientId = null;
//         const usersRef = ref(database, 'users');
//         const usersSnapshot = await get(usersRef);
//         usersSnapshot.forEach(childSnapshot => {
//             const data = childSnapshot.val();
//             if (data.fullName.toLowerCase() === recipientName.toLowerCase() && data.accountNumber === recipientAccount) {
//                 recipientId = childSnapshot.key;
//             }
//         });
//         if (!recipientId) {
//             throw new Error('Recipient not found or name does not match account number.');
//         }

//         const recipientData = (await get(ref(database, `users/${recipientId}`))).val();
//         if (!recipientData) {
//             throw new Error('Recipient data unavailable.');
//         }

//         // Prevent self-transfer
//         if (fromUserId === recipientId) {
//             throw new Error('Cannot send payment to your own account.');
//         }

//         // Perform atomic transaction
//         const updates = {};
//         updates[`users/${fromUserId}/balance`] = senderData.balance - amount;
//         updates[`users/${recipientId}/balance`] = (recipientData.balance || 0) + amount;
//         await update(ref(database), updates);

//         // Store payment record
//         const paymentRef = push(ref(database, 'payments'));
//         const paymentId = paymentRef.key;
//         await set(paymentRef, {
//             id: paymentId,
//             fromUserId: fromUserId,
//             toAccountNumber: recipientAccount,
//             toUserId: recipientId,
//             amount: amount,
//             channel: channel,
//             description: description || null,
//             userId: fromUserId,
//             timestamp: Date.now()
//         });

//         console.log('Payment database update successful, attempting external API');
//         try {
//             const response = await fetch('http://localhost:3000/api/payments', {
//                 method: 'POST',
//                 headers: { 'Content-Type': 'application/json' },
//                 body: JSON.stringify({
//                     paymentId: paymentId,
//                     fromUserId: fromUserId,
//                     toAccountNumber: recipientAccount,
//                     toUserId: recipientId,
//                     amount: amount,
//                     channel: channel,
//                     description: description || null,
//                     timestamp: new Date().toISOString()
//                 })
//             });
//             if (!response.ok) {
//                 console.warn('External API failed, but database update succeeded');
//             }
//         } catch (apiError) {
//             console.warn('External API call failed:', apiError.message);
//         }

//         paymentResult.innerText = 'Payment successful! Balance updated.';
//         paymentResult.classList.remove('error');
//         paymentResult.classList.add('success');
//         loadBalance(fromUserId);
//         document.getElementById('paymentForm').reset();
//         // Reload transactions and credits after payment
//         if (document.getElementById('transactionTableBody')) {
//             await displayTransactions(fromUserId);
//         }
//         await updateCredits(fromUserId);
//     } catch (err) {
//         console.error('Payment error:', err.message);
//         let errorMessage = err.message;
//         if (err.message.includes('Permission denied')) {
//             errorMessage = 'Database access denied. Please check Firebase configuration.';
//         }
//         paymentResult.innerText = `Error: ${errorMessage}`;
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//     }
// });

// // Logout functionality
// document.getElementById('logoutButton')?.addEventListener('click', () => {
//     signOut(auth).then(() => {
//         console.log('Logout successful');
//         window.location.href = 'auth.html';
//     }).catch((err) => {
//         console.error('Logout error:', err.message);
//     });
// });



// import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
// import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
// import { getDatabase, ref, set, get, update, push, query, orderByChild, equalTo, limitToLast } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// // Firebase configuration
// const firebaseConfig = {
//     apiKey: "AIzaSyC3gu_fRm9HcbonEps3PgL3pbroge-TwNA",
//     authDomain: "p2p-payment-system-viketh.firebaseapp.com",
//     databaseURL: "https://p2p-payment-system-viketh-default-rtdb.firebaseio.com",
//     projectId: "p2p-payment-system-viketh",
//     storageBucket: "p2p-payment-system-viketh.firebasestorage.app",
//     messagingSenderId: "282705991485",
//     appId: "1:282705991485:web:6d94650e5b189854279754",
//     measurementId: "G-6C3196W133"
// };

// // Initialize Firebase
// const app = initializeApp(firebaseConfig);
// const auth = getAuth(app);
// const database = getDatabase(app);

// console.log('Firebase initialized:', app.name);

// // Load user data
// async function loadUserData(userId) {
//     console.log('Attempting to load user data for UID:', userId);
//     const userRef = ref(database, `users/${userId}`);
//     try {
//         const snapshot = await get(userRef);
//         console.log('Snapshot exists:', snapshot.exists(), 'Data:', snapshot.val());
//         if (!snapshot.exists()) {
//             console.error('User data not found at path:', `users/${userId}`, 'UID:', userId);
//             return;
//         }
//         const userData = snapshot.val();
//         console.log('User data retrieved:', userData);
//         const userNameElement = document.getElementById('userName');
//         const accountNumberElement = document.getElementById('accountNumber');
//         const accountBalanceElement = document.getElementById('accountBalance');
//         const userCreditsElement = document.getElementById('userCredits');
//         if (userNameElement) userNameElement.innerText = userData.fullName || 'User';
//         if (accountNumberElement) accountNumberElement.innerText = userData.accountNumber || 'N/A';
//         if (accountBalanceElement) accountBalanceElement.innerText = `$${userData.balance.toFixed(2)}`;
//         if (userCreditsElement) userCreditsElement.innerText = userData.credits || 0;
//         if (document.getElementById('senderName') && document.getElementById('senderAccount')) {
//             document.getElementById('senderName').innerText = userData.fullName || 'User';
//             document.getElementById('senderAccount').innerText = userData.accountNumber || 'N/A';
//         }
//         // Enable/disable redeem button based on credits
//         const redeemButton = document.getElementById('redeemButton');
//         if (redeemButton) {
//             redeemButton.disabled = (userData.credits || 0) < 10000;
//         }
//     } catch (err) {
//         console.error('Error loading user data:', err.message, 'UID:', userId, 'Path:', `users/${userId}`);
//     }
// }

// // Load balance
// async function loadBalance(userId) {
//     console.log('Attempting to load balance for UID:', userId);
//     const userRef = ref(database, `users/${userId}`);
//     try {
//         const snapshot = await get(userRef);
//         if (!snapshot.exists()) {
//             console.error('No balance data found at path:', `users/${userId}`, 'UID:', userId);
//             const accountBalanceElement = document.getElementById('accountBalance');
//             if (accountBalanceElement) accountBalanceElement.innerText = 'Current Balance: $0.00';
//             return;
//         }
//         const userData = snapshot.val();
//         console.log('Balance data retrieved:', userData);
//         const accountBalanceElement = document.getElementById('accountBalance');
//         if (accountBalanceElement) accountBalanceElement.innerText = `Current Balance: $${userData.balance.toFixed(2)}`;
//     } catch (err) {
//         console.error('Error loading balance:', err.message, 'UID:', userId, 'Path:', `users/${userId}`);
//     }
// }

// // Redeem credits
// async function redeemCredits(userId) {
//     const accountResult = document.getElementById('accountResult');
//     try {
//         const userRef = ref(database, `users/${userId}`);
//         const snapshot = await get(userRef);
//         if (!snapshot.exists()) {
//             throw new Error('User data not found.');
//         }
//         const userData = snapshot.val();
//         if ((userData.credits || 0) < 10000) {
//             throw new Error('Insufficient credits to redeem. Need 10,000 credits.');
//         }
//         const updates = {
//             [`users/${userId}/credits`]: userData.credits - 10000,
//             [`users/${userId}/balance`]: (userData.balance || 0) + 100
//         };
//         await update(ref(database), updates);
//         console.log('Credits redeemed:', { userId, newCredits: updates[`users/${userId}/credits`], newBalance: updates[`users/${userId}/balance`] });
//         accountResult.innerText = 'Successfully redeemed 10,000 credits for $100!';
//         accountResult.classList.remove('error');
//         accountResult.classList.add('success');
//         loadUserData(userId); // Refresh credits and balance
//     } catch (err) {
//         console.error('Credit redemption error:', err.message);
//         accountResult.innerText = `Error: ${err.message}`;
//         accountResult.classList.remove('success');
//         accountResult.classList.add('error');
//     }
// }

// // Load account data
// function loadAccountData(userId) {
//     loadUserData(userId);
//     // Add redeem button listener
//     const redeemButton = document.getElementById('redeemButton');
//     if (redeemButton) {
//         redeemButton.addEventListener('click', () => redeemCredits(userId));
//     }
// }

// // Auth state listener
// onAuthStateChanged(auth, (user) => {
//     console.log('Auth state changed:', user ? `Logged in as ${user.email} (${user.uid})` : 'Logged out', user?.uid);
//     const currentPage = window.location.pathname.split('/').pop();
//     const authNavLinks = document.getElementById('authNavLinks');
//     if (user) {
//         if (currentPage === 'auth.html' || currentPage === 'login.html' || currentPage === 'signup.html') {
//             console.log('User already logged in, redirecting to dashboard.html:', user.uid);
//             const authResult = document.getElementById('authResult');
//             if (authResult) {
//                 authResult.innerText = 'You are already logged in. Redirecting to dashboard...';
//                 authResult.classList.remove('error');
//                 authResult.classList.add('success');
//             }
//             setTimeout(() => {
//                 window.location.href = 'dashboard.html';
//             }, 1000);
//         }
//         if (currentPage === 'dashboard.html' || currentPage === 'payment.html' || currentPage === 'account.html') {
//             loadUserData(user.uid);
//             if (currentPage === 'payment.html') loadBalance(user.uid);
//             if (currentPage === 'account.html') loadAccountData(user.uid);
//         }
//         if (authNavLinks) {
//             authNavLinks.innerHTML = `
//                 <li><a href="dashboard.html" class="${currentPage === 'dashboard.html' ? 'nav-active' : ''}">Dashboard</a></li>
//                 <li><a href="payment.html" class="${currentPage === 'payment.html' ? 'nav-active' : ''}">Make Payment</a></li>
//                 <li><a href="account.html" class="${currentPage === 'account.html' ? 'nav-active' : ''}">Account</a></li>
//             `;
//         }
//     } else {
//         if (currentPage !== 'auth.html' && currentPage !== 'login.html' && currentPage !== 'signup.html') {
//             console.log('No user authenticated, redirecting to auth.html');
//             window.location.href = 'auth.html';
//         }
//         if (authNavLinks) {
//             authNavLinks.innerHTML = `
//                 <li><a href="signup.html" class="${currentPage === 'signup.html' ? 'nav-active' : ''}">Signup</a></li>
//                 <li><a href="login.html" class="${currentPage === 'login.html' ? 'nav-active' : ''}">Login</a></li>
//                 <li><a href="dashboard.html" class="${currentPage === 'dashboard.html' ? 'nav-active' : ''}">Dashboard</a></li>
//                 <li><a href="payment.html" class="${currentPage === 'payment.html' ? 'nav-active' : ''}">Make Payment</a></li>
//             `;
//         }
//     }
// });

// // Toggle between login and signup (auth.html)
// document.getElementById('toggleAuth')?.addEventListener('click', (e) => {
//     e.preventDefault();
//     const authTitle = document.getElementById('authTitle');
//     const authSubtitle = document.getElementById('authSubtitle');
//     const authButton = document.getElementById('authButton');
//     const fullName = document.getElementById('fullName');
//     const accountNumber = document.getElementById('accountNumber');
//     const initialBalance = document.getElementById('initialBalance');
//     const referral = document.getElementById('referral');
//     const fullNameInput = document.getElementById('fullNameInput');
//     const accountNumberInput = document.getElementById('accountNumberInput');
//     const initialBalanceInput = document.getElementById('initialBalanceInput');
//     const referralInput = document.getElementById('referralInput');

//     if (authTitle.textContent === 'Welcome Back') {
//         authTitle.textContent = 'Create Your P2P Pay Account';
//         authSubtitle.textContent = 'Securely join our payment network';
//         authButton.textContent = 'Register ';
//         authButton.innerHTML += '<i class="fas fa-user-plus"></i>';
//         fullName.style.display = 'block';
//         accountNumber.style.display = 'block';
//         initialBalance.style.display = 'block';
//         referral.style.display = 'block';
//         fullNameInput.setAttribute('required', 'true');
//         accountNumberInput.setAttribute('required', 'true');
//         initialBalanceInput.setAttribute('required', 'true');
//         referralInput.removeAttribute('required');
//         document.getElementById('toggleAuth').textContent = 'Login here';
//     } else {
//         authTitle.textContent = 'Welcome Back';
//         authSubtitle.textContent = 'Access your P2P Pay account';
//         authButton.textContent = 'Login ';
//         authButton.innerHTML += '<i class="fas fa-sign-in-alt"></i>';
//         fullName.style.display = 'none';
//         accountNumber.style.display = 'none';
//         initialBalance.style.display = 'none';
//         referral.style.display = 'none';
//         fullNameInput.removeAttribute('required');
//         accountNumberInput.removeAttribute('required');
//         initialBalanceInput.removeAttribute('required');
//         referralInput.removeAttribute('required');
//         document.getElementById('toggleAuth').textContent = 'Signup here';
//     }
// });

// // Auth Form (auth.html, login.html, signup.html)
// document.getElementById('authForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const email = document.getElementById('email')?.value?.trim();
//     const password = document.getElementById('password')?.value?.trim();
//     const authResult = document.getElementById('authResult');
//     const currentPage = window.location.pathname.split('/').pop();
//     const isSignup = currentPage === 'signup.html' || (currentPage === 'auth.html' && document.getElementById('authTitle')?.textContent === 'Create Your P2P Pay Account');

//     if (!authResult) {
//         console.error('authResult element not found');
//         return;
//     }

//     if (!email || !password) {
//         authResult.innerText = 'Please fill in both email and password.';
//         authResult.classList.remove('success');
//         authResult.classList.add('error');
//         return;
//     }

//     console.log('Attempting authentication:', { email, mode: isSignup ? 'signup' : 'login' });

//     try {
//         if (!isSignup) {
//             // Login
//             await signInWithEmailAndPassword(auth, email, password);
//             authResult.innerText = 'Login successful! Redirecting...';
//             authResult.classList.remove('error');
//             authResult.classList.add('success');
//         } else {
//             // Signup
//             const fullName = document.getElementById('fullNameInput')?.value?.trim();
//             const accountNumber = document.getElementById('accountNumberInput')?.value?.trim();
//             const initialBalanceInput = document.getElementById('initialBalanceInput')?.value;
//             const initialBalance = initialBalanceInput ? parseFloat(initialBalanceInput) : NaN;
//             const referral = document.getElementById('referralInput')?.value?.trim() || null;

//             console.log('Signup form inputs:', { fullName, accountNumber, initialBalance, referral, email });

//             if (!fullName || !accountNumber || isNaN(initialBalance)) {
//                 authResult.innerText = 'Please fill all required fields for signup (Full Name, Account Number, Initial Balance).';
//                 authResult.classList.remove('success');
//                 authResult.classList.add('error');
//                 console.error('Invalid signup inputs:', { fullName, accountNumber, initialBalance });
//                 return;
//             }

//             if (!/^\d{12}$/.test(accountNumber)) {
//                 authResult.innerText = 'Account number must be exactly 12 digits.';
//                 authResult.classList.remove('success');
//                 authResult.classList.add('error');
//                 console.error('Invalid account number:', accountNumber);
//                 return;
//             }

//             if (initialBalance < 0) {
//                 authResult.innerText = 'Initial balance cannot be negative.';
//                 authResult.classList.remove('success');
//                 authResult.classList.add('error');
//                 console.error('Invalid initial balance:', initialBalance);
//                 return;
//             }

//             // Validate referral code
//             let referrerId = null;
//             if (referral) {
//                 const referralQuery = query(ref(database, 'users'), orderByChild('referralCode'), equalTo(referral));
//                 const referralSnapshot = await get(referralQuery);
//                 referralSnapshot.forEach((childSnapshot) => {
//                     const data = childSnapshot.val();
//                     if (data.referralCode === referral) {
//                         referrerId = childSnapshot.key;
//                     }
//                 });
//                 if (!referrerId) {
//                     authResult.innerText = 'Invalid referral code. Please check and try again.';
//                     authResult.classList.remove('success');
//                     authResult.classList.add('error');
//                     console.error('Invalid referral code:', referral);
//                     return;
//                 }
//                 console.log('Valid referral code:', referral, 'Referrer UID:', referrerId);
//             }

//             const userCredential = await createUserWithEmailAndPassword(auth, email, password);
//             const user = userCredential.user;
//             const userData = {
//                 fullName,
//                 accountNumber,
//                 balance: initialBalance,
//                 referral,
//                 referralCode: accountNumber,
//                 email,
//                 credits: 0
//             };
//             console.log('Preparing to save user data:', { uid: user.uid, ...userData });
//             try {
//                 await set(ref(database, `users/${user.uid}`), userData);
//                 console.log('User data saved successfully:', { uid: user.uid, ...userData });

//                 // If referral code used, update referrer's credits
//                 if (referrerId) {
//                     const referrerRef = ref(database, `users/${referrerId}`);
//                     const referrerSnapshot = await get(referrerRef);
//                     if (referrerSnapshot.exists()) {
//                         const referrerData = referrerSnapshot.val();
//                         const updates = {};
//                         updates[`users/${referrerId}/credits`] = (referrerData.credits || 0) + 100;
//                         await update(ref(database), updates);
//                         console.log('Referrer credits updated:', { referrerId, newCredits: updates[`users/${referrerId}/credits`] });
//                     } else {
//                         console.warn('Referrer data not found for UID:', referrerId);
//                     }
//                 }

//                 // Verify write
//                 const verifySnapshot = await get(ref(database, `users/${user.uid}`));
//                 if (!verifySnapshot.exists()) {
//                     throw new Error('Verification failed: User data not found after write.');
//                 }
//                 console.log('Verified user data:', verifySnapshot.val());
//             } catch (dbError) {
//                 console.error('Error saving user data:', dbError.message, 'UID:', user.uid);
//                 authResult.innerText = `Registration failed: Unable to save user data (${dbError.message}). Please try again.`;
//                 authResult.classList.remove('success');
//                 authResult.classList.add('error');
//                 return;
//             }
//             authResult.innerText = referrerId ? 'Registration successful! Your referrer earned 100 credits. Redirecting...' : 'Registration successful! Redirecting...';
//             authResult.classList.remove('error');
//             authResult.classList.add('success');
//             setTimeout(() => {
//                 window.location.href = 'dashboard.html';
//             }, 1000);
//         }
//     } catch (err) {
//         console.error('Authentication error:', err.code, err.message);
//         let errorMessage = 'An error occurred. Please try again.';
//         if (err.code === 'auth/invalid-credential') {
//             errorMessage = 'Invalid email or password. Please check your credentials.';
//         } else if (err.code === 'auth/email-already-in-use') {
//             errorMessage = 'This email is already registered. Try logging in.';
//         } else if (err.code === 'auth/weak-password') {
//             errorMessage = 'Password is too weak. Use at least 6 characters.';
//         } else if (err.code === 'auth/invalid-email') {
//             errorMessage = 'Invalid email format.';
//         } else if (err.code === 'auth/too-many-requests') {
//             errorMessage = 'Too many login attempts. Please try again later.';
//         }
//         authResult.innerText = errorMessage;
//         authResult.classList.remove('success');
//         authResult.classList.add('error');
//     }
// });

// // Payment Form
// document.getElementById('paymentForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const fromUserId = auth.currentUser?.uid;
//     const recipientName = document.getElementById('recipientName').value.trim();
//     const recipientAccount = document.getElementById('recipientAccount').value.trim();
//     const amount = parseFloat(document.getElementById('amount').value);
//     const channel = document.getElementById('channel').value;
//     const description = document.getElementById('description').value.trim();
//     const paymentResult = document.getElementById('paymentResult');

//     if (!fromUserId || !recipientName || !recipientAccount || !amount || !channel) {
//         paymentResult.innerText = 'Please fill all required fields.';
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//         return;
//     }

//     if (!/^\d{12}$/.test(recipientAccount)) {
//         paymentResult.innerText = 'Recipient account number must be exactly 12 digits.';
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//         return;
//     }

//     if (amount <= 0) {
//         paymentResult.innerText = 'Amount must be greater than zero.';
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//         return;
//     }

//     try {
//         console.log('Attempting payment:', { fromUserId, recipientName, recipientAccount, amount, channel });

//         // Fraud detection: Check transactions in last 5 minutes
//         const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
//         const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
//         const transactionQuery = query(
//             ref(database, 'payments'),
//             orderByChild('fromUserId'),
//             equalTo(fromUserId),
//             limitToLast(100)
//         );
//         const transactionSnapshot = await get(transactionQuery);
//         let recentTransactions = [];
//         transactionSnapshot.forEach((childSnapshot) => {
//             const payment = childSnapshot.val();
//             if (payment.timestamp >= fiveMinutesAgo) {
//                 recentTransactions.push(payment);
//             }
//         });
//         console.log('Recent transactions in last 5 minutes:', recentTransactions.length, recentTransactions);
//         if (recentTransactions.length > 5) {
//             const oldestTransaction = recentTransactions.reduce((oldest, current) => 
//                 current.timestamp < oldest.timestamp ? current : oldest, recentTransactions[0]);
//             const timeUntilReset = Math.ceil((oldestTransaction.timestamp + 10 * 60 * 1000 - Date.now()) / 1000 / 60);
//             const errorMessage = `Transaction limit exceeded: Maximum 5 transactions allowed in 5 minutes. Please wait ${timeUntilReset} minute${timeUntilReset > 1 ? 's' : ''} and try again.`;
//             alert(errorMessage);
//             throw new Error(errorMessage);
//         }

//         // Check sender's data
//         const senderSnapshot = await get(ref(database, `users/${fromUserId}`));
//         const senderData = senderSnapshot.val();
//         if (!senderData || !senderData.fullName || !senderData.accountNumber) {
//             throw new Error('Sender credentials are invalid.');
//         }
//         if (senderData.balance < amount) {
//             throw new Error('Insufficient balance.');
//         }

//         // Check recipient by account number
//         const recipientSnapshot = await get(query(ref(database, 'users'), orderByChild('accountNumber'), equalTo(recipientAccount)));
//         let recipientId = null;
//         recipientSnapshot.forEach((childSnapshot) => {
//             const data = childSnapshot.val();
//             if (!data || !data.fullName) {
//                 console.error('Invalid recipient data:', data, 'Account:', recipientAccount);
//                 return;
//             }
//             if (data.fullName.toLowerCase() === recipientName.toLowerCase() && data.accountNumber === recipientAccount) {
//                 recipientId = childSnapshot.key;
//             }
//         });
//         if (!recipientId) {
//             throw new Error('Recipient not found or name does not match account number.');
//         }

//         const recipientData = (await get(ref(database, `users/${recipientId}`))).val();
//         if (!recipientData) {
//             throw new Error('Recipient data unavailable.');
//         }

//         // Prevent self-transfer
//         if (fromUserId === recipientId) {
//             throw new Error('Cannot send payment to your own account.');
//         }

//         // Perform atomic transaction
//         const updates = {};
//         updates[`users/${fromUserId}/balance`] = senderData.balance - amount;
//         updates[`users/${recipientId}/balance`] = (recipientData.balance || 0) + amount;
//         await update(ref(database), updates);

//         // Store payment record
//         const paymentRef = push(ref(database, 'payments'));
//         const paymentId = paymentRef.key;
//         await set(paymentRef, {
//             id: paymentId,
//             fromUserId: fromUserId,
//             toAccountNumber: recipientAccount,
//             toUserId: recipientId,
//             amount: amount,
//             channel: channel,
//             description: description || null,
//             userId: fromUserId,
//             timestamp: Date.now()
//         });

//         console.log('Payment database update successful, attempting external API');
//         try {
//             const response = await fetch('http://localhost:3000/api/payments', {
//                 method: 'POST',
//                 headers: { 'Content-Type': 'application/json' },
//                 body: JSON.stringify({
//                     paymentId: paymentId,
//                     fromUserId: fromUserId,
//                     toAccountNumber: recipientAccount,
//                     toUserId: recipientId,
//                     amount: amount,
//                     channel: channel,
//                     description: description || null,
//                     timestamp: new Date().toISOString()
//                 })
//             });
//             if (!response.ok) {
//                 console.warn('External API failed, but database update succeeded');
//             }
//         } catch (apiError) {
//             console.warn('External API call failed:', apiError.message);
//         }

//         paymentResult.innerText = 'Payment successful! Balance updated.';
//         paymentResult.classList.remove('error');
//         paymentResult.classList.add('success');
//         loadBalance(fromUserId);
//         document.getElementById('paymentForm').reset();
//     } catch (err) {
//         console.error('Payment error:', err.message);
//         let errorMessage = err.message;
//         if (err.message.includes('Permission denied')) {
//             errorMessage = 'Database access denied. Please check Firebase configuration.';
//         }
//         paymentResult.innerText = `Error: ${errorMessage}`;
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//     }
// });

// // Logout functionality
// document.getElementById('logoutButton')?.addEventListener('click', () => {
//     signOut(auth).then(() => {
//         console.log('Logout successful');
//         window.location.href = 'auth.html';
//     }).catch((err) => {
//         console.error('Logout error:', err.message);
//     });
// });


// import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
// import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
// import { getDatabase, ref, set, get, update, push, query, orderByChild, equalTo, limitToLast } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// // Firebase configuration
// const firebaseConfig = {
//     apiKey: "AIzaSyC3gu_fRm9HcbonEps3PgL3pbroge-TwNA",
//     authDomain: "p2p-payment-system-viketh.firebaseapp.com",
//     databaseURL: "https://p2p-payment-system-viketh-default-rtdb.firebaseio.com",
//     projectId: "p2p-payment-system-viketh",
//     storageBucket: "p2p-payment-system-viketh.firebasestorage.app",
//     messagingSenderId: "282705991485",
//     appId: "1:282705991485:web:6d94650e5b189854279754",
//     measurementId: "G-6C3196W133"
// };

// // Initialize Firebase
// const app = initializeApp(firebaseConfig);
// const auth = getAuth(app);
// const database = getDatabase(app);

// console.log('Firebase initialized:', app.name);

// // Load user data
// async function loadUserData(userId) {
//     console.log('Attempting to load user data for UID:', userId);
//     const userRef = ref(database, `users/${userId}`);
//     try {
//         const snapshot = await get(userRef);
//         console.log('Snapshot exists:', snapshot.exists(), 'Data:', snapshot.val());
//         if (!snapshot.exists()) {
//             console.error('User data not found at path:', `users/${userId}`, 'UID:', userId);
//             return;
//         }
//         const userData = snapshot.val();
//         console.log('User data retrieved:', userData);
//         const userNameElement = document.getElementById('userName');
//         const accountNumberElement = document.getElementById('accountNumber');
//         const accountBalanceElement = document.getElementById('accountBalance');
//         const userCreditsElement = document.getElementById('userCredits');
//         if (userNameElement) userNameElement.innerText = userData.fullName || 'User';
//         if (accountNumberElement) accountNumberElement.innerText = userData.accountNumber || 'N/A';
//         if (accountBalanceElement) accountBalanceElement.innerText = `$${(userData.balance ?? 0).toFixed(2)}`;
//         if (userCreditsElement) userCreditsElement.innerText = userData.credits || 0;
//         if (document.getElementById('senderName') && document.getElementById('senderAccount')) {
//             document.getElementById('senderName').innerText = userData.fullName || 'User';
//             document.getElementById('senderAccount').innerText = userData.accountNumber || 'N/A';
//         }
//         // Update credits and redeem button
//         if (userCreditsElement) {
//             await updateCredits(userId);
//             const redeemButton = document.getElementById('redeemButton');
//             if (redeemButton) {
//                 redeemButton.disabled = (userData.credits || 0) < 10000;
//             }
//         }
//     } catch (err) {
//         console.error('Error loading user data:', err.message);
//     }
// }

// // Load balance
// async function loadBalance(userId) {
//     console.log('Attempting to load balance for UID:', userId);
//     const userRef = ref(database, `users/${userId}`);
//     try {
//         const snapshot = await get(userRef);
//         if (!snapshot.exists()) {
//             console.error('No balance data found at path:', `users/${userId}`, 'UID:', userId);
//             return;
//         }
//         const userData = snapshot.val();
//         const accountBalanceElement = document.getElementById('accountBalance');
//         if (accountBalanceElement) {
//             accountBalanceElement.innerText = `$${(userData.balance ?? 0).toFixed(2)}`;
//         }
//     } catch (err) {
//         console.error('Error loading balance:', err.message);
//     }
// }

// // Load transaction history with pagination
// async function loadTransactionHistory(userId, startAt = 0, limit = 10) {
//     console.log('Attempting to load transaction history for UID:', userId, 'Start at:', startAt);
//     const transactionsRef = ref(database, 'payments');
//     const transactionsQuery = query(
//         transactionsRef,
//         orderByChild('fromUserId'),
//         equalTo(userId),
//         limitToLast(limit + startAt)
//     );
//     try {
//         const snapshot = await get(transactionsQuery);
//         const transactions = [];
//         snapshot.forEach(childSnapshot => {
//             transactions.push({ id: childSnapshot.key, ...childSnapshot.val() });
//         });
//         const paginatedTransactions = transactions.slice(Math.max(transactions.length - limit, 0));
//         console.log('Transactions retrieved:', paginatedTransactions);
//         return paginatedTransactions.reverse(); // Newest first
//     } catch (err) {
//         console.error('Error loading transactions:', err.message);
//         return [];
//     }
// }

// // Count total transactions
// async function countTotalTransactions(userId) {
//     console.log('Counting total transactions for UID:', userId);
//     const transactionsRef = ref(database, 'payments');
//     const transactionsQuery = query(
//         transactionsRef,
//         orderByChild('fromUserId'),
//         equalTo(userId)
//     );
//     try {
//         const snapshot = await get(transactionsQuery);
//         const count = snapshot.exists() ? snapshot.size : 0;
//         console.log('Total transactions:', count);
//         return count;
//     } catch (err) {
//         console.error('Error counting transactions:', err.message);
//         return 0;
//     }
// }

// // Update credits based on transaction count
// async function updateCredits(userId) {
//     console.log('Updating credits for UID:', userId);
//     try {
//         const transactionCount = await countTotalTransactions(userId);
//         const credits = Math.floor(transactionCount / 20) * 100; // 100 credits per 20 transactions
//         const userRef = ref(database, `users/${userId}`);
//         await update(userRef, { credits });
//         const userCreditsElement = document.getElementById('userCredits');
//         if (userCreditsElement) {
//             userCreditsElement.innerText = credits;
//             const redeemButton = document.getElementById('redeemButton');
//             if (redeemButton) {
//                 redeemButton.disabled = credits < 10000;
//             }
//         }
//         console.log('Credits updated:', credits);
//     } catch (err) {
//         console.error('Error updating credits:', err.message);
//     }
// }

// // Display transactions
// async function displayTransactions(userId, append = false, startAt = 0) {
//     const transactionTableBody = document.getElementById('transactionTableBody');
//     if (!transactionTableBody) return;

//     const limit = 10;
//     const transactions = await loadTransactionHistory(userId, startAt, limit);
//     if (!append) {
//         transactionTableBody.innerHTML = '';
//     }

//     if (transactions.length === 0) {
//         transactionTableBody.innerHTML = '<tr><td colspan="5">No transactions found.</td></tr>';
//         return;
//     }

//     transactions.forEach(transaction => {
//         const row = document.createElement('tr');
//         row.innerHTML = `
//             <td>${new Date(transaction.timestamp).toLocaleDateString()}</td>
//             <td>${transaction.toAccountNumber || 'Unknown'}</td>
//             <td>$${transaction.amount.toFixed(2)}</td>
//             <td>${transaction.channel || '-'}</td>
//             <td>${transaction.description || '-'}</td>
//         `;
//         transactionTableBody.appendChild(row);
//     });

//     // Update transaction count
//     const transactionCount = await countTotalTransactions(userId);
//     const transactionCountElement = document.getElementById('transactionCount');
//     if (transactionCountElement) {
//         transactionCountElement.innerText = transactionCount;
//     }

//     // Handle Load More button
//     const loadMoreButton = document.getElementById('loadMoreButton');
//     if (loadMoreButton) {
//         loadMoreButton.style.display = transactions.length < limit ? 'none' : 'block';
//         loadMoreButton.onclick = () => displayTransactions(userId, true, startAt + limit);
//     }
// }

// // Handle authentication state with delayed redirect
// onAuthStateChanged(auth, async (user) => {
//     console.log('Auth state changed:', user ? user.uid : 'No user');
//     if (user) {
//         await loadUserData(user.uid);
//         await loadBalance(user.uid);
//         if (document.getElementById('transactionTableBody')) {
//             await displayTransactions(user.uid);
//         }
//         // Delay redirect to ensure auth settles
//         if (window.location.pathname.includes('auth.html') || window.location.pathname.includes('signup.html') || window.location.pathname.includes('login.html')) {
//             setTimeout(() => {
//                 window.location.href = 'dashboard.html';
//             }, 500);
//         }
//     } else {
//         if (!window.location.pathname.includes('auth.html') && !window.location.pathname.includes('signup.html') && !window.location.pathname.includes('login.html')) {
//             window.location.href = 'auth.html';
//         }
//     }
// });

// // Login functionality with enhanced error handling
// document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const email = document.getElementById('email')?.value?.trim();
//     const password = document.getElementById('password')?.value?.trim();
//     const loginResult = document.getElementById('loginResult');
//     if (!email || !password) {
//         loginResult.innerText = 'Please fill in all fields.';
//         loginResult.classList.remove('success');
//         loginResult.classList.add('error');
//         console.error('Login failed: Missing email or password');
//         return;
//     }
//     try {
//         console.log('Attempting login with email:', email);
//         await signInWithEmailAndPassword(auth, email, password);
//         loginResult.innerText = 'Login successful! Redirecting...';
//         loginResult.classList.remove('error');
//         loginResult.classList.add('success');
//         console.log('Login successful, redirecting to dashboard');
//     } catch (err) {
//         console.error('Login error:', err.code, err.message);
//         let errorMessage = err.message;
//         if (err.code === 'auth/invalid-credential') {
//             errorMessage = 'Invalid email or password.';
//         } else if (err.code === 'auth/too-many-requests') {
//             errorMessage = 'Too many attempts. Please try again later.';
//         } else if (err.message.includes('network')) {
//             errorMessage = 'Network error. Please check your connection.';
//         }
//         loginResult.innerText = `Error: ${errorMessage}`;
//         loginResult.classList.remove('success');
//         loginResult.classList.add('error');
//     }
// });

// // Signup functionality
// document.getElementById('signupForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const fullName = document.getElementById('fullName')?.value?.trim();
//     const email = document.getElementById('email')?.value?.trim();
//     const password = document.getElementById('password')?.value?.trim();
//     const confirmPassword = document.getElementById('confirmPassword')?.value?.trim();
//     const signupResult = document.getElementById('signupResult');
//     if (!fullName || !email || !password || !confirmPassword) {
//         signupResult.innerText = 'Please fill in all fields.';
//         signupResult.classList.remove('success');
//         signupResult.classList.add('error');
//         console.error('Signup failed: Missing fields');
//         return;
//     }
//     if (password !== confirmPassword) {
//         signupResult.innerText = 'Passwords do not match.';
//         signupResult.classList.remove('success');
//         signupResult.classList.add('error');
//         console.error('Signup failed: Passwords do not match');
//         return;
//     }
//     try {
//         const userCredential = await createUserWithEmailAndPassword(auth, email, password);
//         const user = userCredential.user;
//         const accountNumber = `ACC${Math.floor(1000000000 + Math.random() * 9000000000)}`;
//         await set(ref(database, `users/${user.uid}`), {
//             fullName,
//             email,
//             accountNumber,
//             balance: 0,
//             credits: 0
//         });
//         signupResult.innerText = 'Account created successfully! Redirecting...';
//         signupResult.classList.remove('error');
//         signupResult.classList.add('success');
//         console.log('Signup successful for:', email);
//         setTimeout(() => window.location.href = 'dashboard.html', 1000);
//     } catch (err) {
//         console.error('Signup error:', err.code, err.message);
//         signupResult.innerText = `Error: ${err.message}`;
//         signupResult.classList.remove('success');
//         signupResult.classList.add('error');
//     }
// });

// // Payment functionality
// document.getElementById('paymentForm')?.addEventListener('submit', async (e) => {
//     e.preventDefault();
//     const recipientName = document.getElementById('recipientName')?.value?.trim();
//     const recipientAccount = document.getElementById('recipientAccount')?.value?.trim();
//     const amount = parseFloat(document.getElementById('amount')?.value);
//     const channel = document.getElementById('channel')?.value?.trim();
//     const description = document.getElementById('description')?.value?.trim() || null;
//     const paymentResult = document.getElementById('paymentResult');

//     // Enhanced input validation
//     if (!recipientName || !recipientAccount || !amount || !channel) {
//         paymentResult.innerText = 'Please fill in all required fields.';
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//         console.error('Payment failed: Missing required fields');
//         return;
//     }
//     if (isNaN(amount) || amount <= 0) {
//         paymentResult.innerText = 'Amount must be a valid number greater than zero.';
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//         console.error('Payment failed: Invalid amount', amount);
//         return;
//     }

//     try {
//         const user = auth.currentUser;
//         if (!user) {
//             paymentResult.innerText = 'User not authenticated. Please log in.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             console.error('Payment failed: No authenticated user');
//             return;
//         }
//         const fromUserId = user.uid;
//         const userRef = ref(database, `users/${fromUserId}`);
//         const userSnapshot = await get(userRef);
//         if (!userSnapshot.exists()) {
//             paymentResult.innerText = 'User data not found.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             console.error('Payment failed: User data not found at', `users/${fromUserId}`);
//             return;
//         }
//         const senderData = userSnapshot.val();
//         if (senderData.balance === undefined || senderData.balance < amount) {
//             paymentResult.innerText = 'Insufficient balance or balance not initialized.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             console.error('Payment failed: Insufficient balance', senderData.balance, 'for amount', amount);
//             return;
//         }

//         // Find recipient by accountNumber only
//         let recipientId = null;
//         const usersRef = ref(database, 'users');
//         const usersSnapshot = await get(usersRef);
//         console.log('Searching for recipient with account:', recipientAccount);
//         usersSnapshot.forEach(childSnapshot => {
//             const data = childSnapshot.val();
//             if (data.accountNumber === recipientAccount) {
//                 console.log('Recipient found:', data.fullName, data.accountNumber);
//                 recipientId = childSnapshot.key;
//             }
//         });
//         if (!recipientId) {
//             paymentResult.innerText = 'Recipient not found or invalid account number.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             console.error('Payment failed: No user found with accountNumber', recipientAccount);
//             return;
//         }

//         const recipientData = (await get(ref(database, `users/${recipientId}`))).val();
//         if (!recipientData) {
//             paymentResult.innerText = 'Recipient data unavailable.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             console.error('Payment failed: Recipient data unavailable for ID', recipientId);
//             return;
//         }

//         // Prevent self-transfer
//         if (fromUserId === recipientId) {
//             paymentResult.innerText = 'Cannot send payment to your own account.';
//             paymentResult.classList.remove('success');
//             paymentResult.classList.add('error');
//             console.error('Payment failed: Self-transfer attempted');
//             return;
//         }

//         // Perform atomic transaction
//         const updates = {};
//         updates[`users/${fromUserId}/balance`] = senderData.balance - amount;
//         updates[`users/${recipientId}/balance`] = (recipientData.balance ?? 0) + amount;
//         console.log('Attempting balance update:', updates);
//         await update(ref(database), updates);

//         // Store payment record
//         const paymentRef = push(ref(database, 'payments'));
//         const paymentId = paymentRef.key;
//         await set(paymentRef, {
//             id: paymentId,
//             fromUserId: fromUserId,
//             toAccountNumber: recipientAccount,
//             toUserId: recipientId,
//             amount: amount,
//             channel: channel,
//             description: description,
//             userId: fromUserId,
//             timestamp: Date.now()
//         });
//         console.log('Payment recorded:', { paymentId, fromUserId, toAccountNumber: recipientAccount, amount });

//         // Skip external API call for debugging
//         /*
//         console.log('Skipping external API call for debugging');
//         try {
//             const response = await fetch('http://localhost:3000/api/payments', {
//                 method: 'POST',
//                 headers: { 'Content-Type': 'application/json' },
//                 body: JSON.stringify({
//                     paymentId: paymentId,
//                     fromUserId: fromUserId,
//                     toAccountNumber: recipientAccount,
//                     toUserId: recipientId,
//                     amount: amount,
//                     channel: channel,
//                     description: description,
//                     timestamp: new Date().toISOString()
//                 })
//             });
//             if (!response.ok) {
//                 console.warn('External API failed, but database update succeeded');
//             }
//         } catch (apiError) {
//             console.warn('External API call failed:', apiError.message);
//         }
//         */

//         paymentResult.innerText = 'Payment successful! Balance updated.';
//         paymentResult.classList.remove('error');
//         paymentResult.classList.add('success');
//         loadBalance(fromUserId);
//         document.getElementById('paymentForm').reset();
//         // Reload transactions and credits after payment
//         if (document.getElementById('transactionTableBody')) {
//             await displayTransactions(fromUserId);
//         }
//         await updateCredits(fromUserId);
//     } catch (err) {
//         console.error('Payment error:', err.code, err.message);
//         let errorMessage = err.message;
//         if (err.message.includes('Permission denied')) {
//             errorMessage = 'Database access denied. Check Firebase rules for users write permissions.';
//         } else if (err.code === 'auth/unauthenticated') {
//             errorMessage = 'User not authenticated. Please log in again.';
//         }
//         paymentResult.innerText = `Error: ${errorMessage}`;
//         paymentResult.classList.remove('success');
//         paymentResult.classList.add('error');
//     }
// });

// // Logout functionality
// document.getElementById('logoutButton')?.addEventListener('click', () => {
//     signOut(auth).then(() => {
//         console.log('Logout successful');
//         window.location.href = 'auth.html';
//     }).catch((err) => {
//         console.error('Logout error:', err.message);
//     });
// });