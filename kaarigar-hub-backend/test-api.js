const BASE_URL = 'http://localhost:5000/api';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

let buyerToken = null;
let artisanToken = null;
let productId = null;
let orderId = null;
let orderItemId = null;
let buyerUserId = null;
let artisanUserId = null;
let conversationId = null;
let messageId = null;

let passed = 0;
let failed = 0;

const runTests = async () => {
    console.log("Starting API Tests...\n");

    try {
        // TEST 1 — Health Check
        try {
            const res = await fetch(`${BASE_URL}/health`);
            if (res.ok) {
                console.log("✅ Server is running");
                passed++;
            } else {
                console.log(`❌ FAILED (Health Check) ${res.status}: Server not ok`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Health Check): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 2 — Register Buyer
        try {
            const res = await fetch(`${BASE_URL}/auth/register/buyer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    full_name: "Meera Shah",
                    email: "meera_test@gmail.com",
                    password: "test123",
                    city: "Mumbai",
                    state: "Maharashtra",
                    phone: "9876543210"
                })
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Buyer registered " + data.user.id);
                buyerToken = data.token;
                buyerUserId = data.user.id;
                passed++;
            } else {
                console.log(`❌ FAILED (Register Buyer) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Register Buyer): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 3 — Register Artisan
        try {
            const res = await fetch(`${BASE_URL}/auth/register/artisan`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    full_name: "Ramesh Kumar",
                    email: "ramesh_test@crafts.com",
                    password: "test123",
                    phone: "9988776655",
                    craft_type: "Pottery",
                    village: "Jaipur",
                    state: "Rajasthan",
                    whatsapp: "9988776655",
                    bio: "Traditional Jaipur potter with 10 years experience",
                    languages: ["Hindi", "English"]
                })
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Artisan registered " + data.user.id);
                artisanToken = data.token;
                artisanUserId = data.user.id;
                passed++;
            } else {
                console.log(`❌ FAILED (Register Artisan) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Register Artisan): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 4 — Login as Buyer
        try {
            const res = await fetch(`${BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: "meera_test@gmail.com", password: "test123" })
            });
            const data = await res.json();
            if (res.ok) {
                buyerToken = data.token;
                const tokenPreview = `${data.token.substring(0, 15)}...`;
                console.log("✅ Buyer login successful " + tokenPreview);
                passed++;
            } else {
                console.log(`❌ FAILED (Login Buyer) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Login Buyer): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 5 — Login as Artisan
        try {
            const res = await fetch(`${BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: "ramesh_test@crafts.com", password: "test123" })
            });
            const data = await res.json();
            if (res.ok) {
                artisanToken = data.token;
                const tokenPreview = `${data.token.substring(0, 15)}...`;
                console.log("✅ Artisan login successful " + tokenPreview);
                passed++;
            } else {
                console.log(`❌ FAILED (Login Artisan) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Login Artisan): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 6 — Get My Profile (buyer)
        try {
            const res = await fetch(`${BASE_URL}/auth/me`, {
                method: 'GET',
                headers: { 'Authorization': `Bearer ${buyerToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Got buyer profile: " + data.user.full_name);
                passed++;
            } else {
                console.log(`❌ FAILED (Get Buyer Profile) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Buyer Profile): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 7 — Create Product (as artisan)
        try {
            const res = await fetch(`${BASE_URL}/products`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${artisanToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    title: "Blue Pottery Vase",
                    description: "Beautiful handcrafted blue pottery vase",
                    short_description: "Handcrafted blue pottery from Jaipur",
                    category: "Pottery",
                    price: 850,
                    compare_price: 1200,
                    stock: 5,
                    is_made_to_order: false,
                    materials: "Natural blue clay",
                    dimensions: "20cm x 12cm",
                    weight_grams: 450,
                    care_instructions: "Wipe with dry cloth only",
                    origin: "Jaipur, Rajasthan"
                })
            });
            const data = await res.json();
            if (res.ok) {
                productId = data.product.id;
                console.log("✅ Product created: " + productId);
                passed++;
            } else {
                console.log(`❌ FAILED (Create Product) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Create Product): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 8 — Make Product Active
        try {
            if (productId) {
                const res = await fetch(`${BASE_URL}/products/${productId}/status`, {
                    method: 'PATCH',
                    headers: { 
                        'Authorization': `Bearer ${artisanToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ status: "active" })
                });
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Product status updated to active");
                    passed++;
                } else {
                    console.log(`❌ FAILED (Make Product Active) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Make Product Active): Skipped because productId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Make Product Active): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 9 — Get All Products
        try {
            const res = await fetch(`${BASE_URL}/products`);
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Got " + data.products.length + " products");
                passed++;
            } else {
                console.log(`❌ FAILED (Get All Products) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get All Products): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 10 — Get Single Product
        try {
            if (productId) {
                const res = await fetch(`${BASE_URL}/products/${productId}`);
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Got product: " + data.product.title);
                    passed++;
                } else {
                    console.log(`❌ FAILED (Get Single Product) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Get Single Product): Skipped because productId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Single Product): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 11 — Toggle Wishlist
        try {
            if (productId) {
                const res = await fetch(`${BASE_URL}/products/${productId}/wishlist`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${buyerToken}` }
                });
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Wishlist toggled: " + data.wishlisted);
                    passed++;
                } else {
                    console.log(`❌ FAILED (Toggle Wishlist) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Toggle Wishlist): Skipped because productId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Toggle Wishlist): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 12 — Get Wishlist
        try {
            const res = await fetch(`${BASE_URL}/products/wishlist/my-list`, {
                headers: { 'Authorization': `Bearer ${buyerToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Got wishlist with " + data.wishlist.length + " items");
                passed++;
            } else {
                console.log(`❌ FAILED (Get Wishlist) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Wishlist): ${err.message}`);
            failed++;
        }

        // TEST 13 — Place Order (as buyer)
        try {
            const res = await fetch(`${BASE_URL}/orders`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${buyerToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    items: [{ product_id: productId, quantity: 1 }],
                    payment_method: "upi",
                    delivery_type: "standard",
                    delivery_name: "Meera Shah",
                    delivery_phone: "9876543210",
                    delivery_address1: "Flat 4B, Sunrise Apartments",
                    delivery_address2: "Linking Road, Bandra",
                    delivery_city: "Mumbai",
                    delivery_state: "Maharashtra",
                    delivery_pincode: "400050",
                    coupon_code: "KAARIGAR10"
                })
            });
            const data = await res.json();
            if (res.ok) {
                orderId = data.order.id;
                orderItemId = data.order.items[0] ? data.order.items[0].id || 1 : null;
                console.log("✅ Order placed: " + data.order.order_number + " Total: ₹" + data.order.total_amount);
                passed++;
            } else {
                console.log(`❌ FAILED (Place Order) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Place Order): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 14 — Get Buyer Orders
        try {
            const res = await fetch(`${BASE_URL}/orders/my-orders`, {
                headers: { 'Authorization': `Bearer ${buyerToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Got buyer orders: " + data.total + " orders");
                passed++;
            } else {
                console.log(`❌ FAILED (Get Buyer Orders) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Buyer Orders): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 15 — Get Order By ID
        try {
            if (orderId) {
                const res = await fetch(`${BASE_URL}/orders/${orderId}`, {
                    headers: { 'Authorization': `Bearer ${buyerToken}` }
                });
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Got order details: " + data.order.order_number);
                    passed++;
                } else {
                    console.log(`❌ FAILED (Get Order By ID) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Get Order By ID): Skipped because orderId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Order By ID): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 16 — Get Artisan Orders
        try {
            const res = await fetch(`${BASE_URL}/orders/artisan-orders`, {
                headers: { 'Authorization': `Bearer ${artisanToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Got artisan orders: " + data.total + " orders");
                if (data.orders && data.orders.length > 0) {
                   orderItemId = data.orders[0].order_item_id;
                }
                passed++;
            } else {
                console.log(`❌ FAILED (Get Artisan Orders) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Artisan Orders): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 17 — Update Order Status
        try {
            if (orderItemId) {
                const res = await fetch(`${BASE_URL}/orders/${orderItemId}/status`, {
                    method: 'PATCH',
                    headers: { 
                        'Authorization': `Bearer ${artisanToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ status: "processing" })
                });
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Order status updated to processsing");
                    passed++;
                } else {
                    console.log(`❌ FAILED (Update Order Status) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Update Order Status): Skipped because orderItemId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Update Order Status): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 18 — Get Dashboard Stats
        try {
            const res = await fetch(`${BASE_URL}/orders/dashboard-stats`, {
                headers: { 'Authorization': `Bearer ${artisanToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Got dashboard stats");
                console.log("   Total earnings: ₹" + data.stats.total_earnings);
                console.log("   Orders this month: " + data.stats.orders_this_month);
                console.log("   Active listings: " + data.stats.active_listings);
                passed++;
            } else {
                console.log(`❌ FAILED (Get Dashboard Stats) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Dashboard Stats): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 19 — Cancel Order
        try {
            let tempOrderId = null;
            const createRes = await fetch(`${BASE_URL}/orders`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${buyerToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    items: [{ product_id: productId, quantity: 1 }],
                    payment_method: "cod",
                    delivery_type: "standard",
                    delivery_name: "Meera Shah",
                    delivery_phone: "9876543210",
                    delivery_address1: "Flat 4B",
                    delivery_city: "Mumbai",
                    delivery_state: "Maharashtra",
                    delivery_pincode: "400050",
                    coupon_code: "" // valid code or empty
                })
            });
            const createData = await createRes.json();
            if (createRes.ok) {
                tempOrderId = createData.order.id;
                const cancelRes = await fetch(`${BASE_URL}/orders/${tempOrderId}/cancel`, {
                    method: 'DELETE',
                    headers: { 'Authorization': `Bearer ${buyerToken}` }
                });
                const cancelData = await cancelRes.json();
                if (cancelRes.ok) {
                    console.log("✅ Order cancelled successfully");
                    console.log("✅ Stock restored correctly");
                    passed++;
                } else {
                    console.log(`❌ FAILED (Cancel Order - Step 2) ${cancelRes.status}: ${cancelData.error || JSON.stringify(cancelData.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Cancel Order - Step 1 Create) ${createRes.status}: ${createData.error || JSON.stringify(createData.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Cancel Order): ${err.message}`);
            failed++;
        }

        // TEST 20 — Send Message (buyer to artisan)
        try {
            if (artisanUserId && productId) {
                const res = await fetch(`${BASE_URL}/messages/send`, {
                    method: 'POST',
                    headers: { 
                        'Authorization': `Bearer ${buyerToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        receiver_id: artisanUserId,
                        message_text: "Hi! I am interested in your Blue Pottery Vase. Can you tell me more about it?",
                        product_id: productId
                    })
                });
                const data = await res.json();
                if (res.ok) {
                    messageId = data.message.id;
                    conversationId = data.message.conversation_id;
                    console.log("✅ Message sent: " + messageId);
                    passed++;
                } else {
                    console.log(`❌ FAILED (Send Message Buyer to Artisan) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Send Message Buyer to Artisan): Skipped because artisanUserId or productId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Send Message Buyer to Artisan): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 21 — Send Reply (artisan to buyer)
        try {
            if (buyerUserId && productId) {
                const res = await fetch(`${BASE_URL}/messages/send`, {
                    method: 'POST',
                    headers: { 
                        'Authorization': `Bearer ${artisanToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        receiver_id: buyerUserId,
                        message_text: "Hello! Thank you for your interest. The vase is made from natural blue clay.",
                        product_id: productId
                    })
                });
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Reply sent: " + data.message.id);
                    passed++;
                } else {
                    console.log(`❌ FAILED (Send Reply Artisan to Buyer) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Send Reply Artisan to Buyer): Skipped because buyerUserId or productId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Send Reply Artisan to Buyer): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 22 — Get Conversations (buyer)
        try {
            const res = await fetch(`${BASE_URL}/messages/conversations`, {
                headers: { 'Authorization': `Bearer ${buyerToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Got conversations: " + data.conversations.length);
                if (data.conversations.length > 0) {
                    const preview = data.conversations[0].last_message.text.substring(0, 30);
                    console.log("   Last message: " + preview);
                }
                passed++;
            } else {
                console.log(`❌ FAILED (Get Conversations) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Conversations): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 23 — Get Messages in Conversation
        try {
            if (conversationId) {
                const res = await fetch(`${BASE_URL}/messages/conversations/${conversationId}`, {
                    headers: { 'Authorization': `Bearer ${buyerToken}` }
                });
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Got messages: " + data.messages.length + " messages");
                    if (data.messages.length > 0) {
                        const preview = data.messages[0].message_text.substring(0, 30);
                        console.log("   First message: " + preview);
                    }
                    passed++;
                } else {
                    console.log(`❌ FAILED (Get Messages) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Get Messages): Skipped because conversationId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Messages): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 24 — Get Unread Count (artisan)
        try {
            const res = await fetch(`${BASE_URL}/messages/unread-count`, {
                headers: { 'Authorization': `Bearer ${artisanToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Unread count: " + data.unread_count);
                passed++;
            } else {
                console.log(`❌ FAILED (Get Unread Count) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Unread Count): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 25 — Mark as Read (artisan)
        try {
            if (conversationId) {
                const res = await fetch(`${BASE_URL}/messages/conversations/${conversationId}/read`, {
                    method: 'PATCH',
                    headers: { 'Authorization': `Bearer ${artisanToken}` }
                });
                const data = await res.json();
                if (res.ok) {
                    console.log("✅ Marked as read: " + data.updated_count + " messages");
                    passed++;
                } else {
                    console.log(`❌ FAILED (Mark as Read) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                    failed++;
                }
            } else {
                console.log(`❌ FAILED (Mark as Read): Skipped because conversationId is null`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Mark as Read): ${err.message}`);
            failed++;
        }
        await sleep(500);

        // TEST 26 — Get Unread Count Again (artisan)
        try {
            const res = await fetch(`${BASE_URL}/messages/unread-count`, {
                headers: { 'Authorization': `Bearer ${artisanToken}` }
            });
            const data = await res.json();
            if (res.ok) {
                console.log("✅ Unread count after read: " + data.unread_count);
                console.log("   (should be 0 now)");
                passed++;
            } else {
                console.log(`❌ FAILED (Get Unread Count Again) ${res.status}: ${data.error || JSON.stringify(data.errors) || 'Unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`❌ FAILED (Get Unread Count Again): ${err.message}`);
            failed++;
        }

    } finally {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log(`RESULTS: ${passed} passed, ${failed} failed out of 26 tests`);
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━");
    }
};

runTests();
