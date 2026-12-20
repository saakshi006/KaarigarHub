(function () {
    const apiBase = (window.KAARIGAR_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
    const storage = window.localStorage;

    async function request(path, options) {
        const settings = options || {};
        const headers = new Headers(settings.headers || {});
        const token = storage.getItem('authToken');

        if (token) headers.set('Authorization', `Bearer ${token}`);
        if (settings.body && !(settings.body instanceof FormData)) {
            headers.set('Content-Type', 'application/json');
            settings.body = JSON.stringify(settings.body);
        }

        let response;
        try {
            response = await fetch(`${apiBase}${path}`, { ...settings, headers });
        } catch (error) {
            throw new Error(`Could not connect to Kaarigar Hub API at ${apiBase}. Start the backend or configure its URL.`);
        }

        let data;
        try {
            data = await response.json();
        } catch (error) {
            data = {};
        }

        if (!response.ok) {
            const details = Array.isArray(data.errors) ? data.errors.join(', ') : data.error || data.message;
            throw new Error(details || `Request failed (${response.status})`);
        }
        return data;
    }

    function saveAuth(payload) {
        if (!payload || !payload.token || !payload.user) {
            throw new Error('The server returned an incomplete sign-in response.');
        }
        storage.setItem('authToken', payload.token);
        storage.setItem('userInfo', JSON.stringify(payload.user));
        storage.setItem('user', payload.user.full_name);
        storage.setItem('userId', String(payload.user.id));
        if (payload.user.role === 'artisan') storage.setItem('isArtisan', 'true');
        else storage.removeItem('isArtisan');
    }

    function currentUser() {
        try {
            return JSON.parse(storage.getItem('userInfo') || 'null');
        } catch (error) {
            return null;
        }
    }

    function clearAuth() {
        ['authToken', 'userInfo', 'user', 'userId', 'isArtisan'].forEach(key => storage.removeItem(key));
    }

    function addToCart(product, quantity) {
        const productId = Number(product.id);
        const qty = Number(quantity);
        if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(qty) || qty < 1 || qty > 99) {
            throw new Error('This product cannot be added to your cart.');
        }

        const cart = JSON.parse(storage.getItem('cart') || '[]');
        if (!Array.isArray(cart)) throw new Error('Your saved cart is invalid. Clear it and try again.');
        const existing = cart.find(item => item && Number(item.product_id || item.id) === productId);
        if (existing) {
            const existingQuantity = Number(existing.qty);
            if (!Number.isInteger(existingQuantity) || existingQuantity < 1 || existingQuantity + qty > 99) {
                throw new Error('The saved quantity for this product is invalid or exceeds the limit.');
            }
            existing.product_id = productId;
            existing.qty = existingQuantity + qty;
        } else {
            const price = Number(product.price);
            if (!Number.isFinite(price) || price <= 0) throw new Error('This product has an invalid price.');
            cart.push({
                product_id: productId,
                name: product.title,
                price,
                artisan: product.artisan && product.artisan.full_name,
                location: product.artisan && [product.artisan.city, product.artisan.state].filter(Boolean).join(', '),
                img: imageURL(product.primary_image || (Array.isArray(product.images) && product.images[0] && product.images[0].image_url)),
                is_made_to_order: Boolean(product.is_made_to_order),
                qty
            });
        }
        storage.setItem('cart', JSON.stringify(cart));
        return cart;
    }

    function escapeHTML(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[character]);
    }

    function imageURL(path) {
        if (!path) return '';
        if (/^https?:\/\//i.test(path)) return path;
        return `${apiBase.replace(/\/api$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
    }

    window.KaarigarAPI = {
        request,
        saveAuth,
        currentUser,
        clearAuth,
        addToCart,
        escapeHTML,
        imageURL,
        get baseURL() { return apiBase; }
    };
})();
