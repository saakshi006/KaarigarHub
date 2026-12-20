(function () {
    const localHosts = ['localhost', '127.0.0.1'];
    const localApiUrl = 'http://localhost:5000/api';
    const hostedApiUrl = 'https://YOUR-RENDER-SERVICE.onrender.com/api';

    window.KAARIGAR_API_BASE_URL = localHosts.includes(window.location.hostname)
        ? localApiUrl
        : hostedApiUrl;
})();
