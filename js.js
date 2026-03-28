document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('searchInput');
    const searchBtn   = document.getElementById('searchBtn');
    const cocktailRow = document.getElementById('cocktailRow');
    const spinner     = document.getElementById('loadingSpinner');
    const debugInfo   = document.getElementById('debugInfo');
    const detailModal = new bootstrap.Modal(document.getElementById('detailModal'));

    let currentDrinks = [];

    fetchCocktails('margarita');

    searchBtn.addEventListener('click', () => {
        const query = searchInput.value.trim();
        if (query) fetchCocktails(query);
    });

    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const query = searchInput.value.trim();
            if (query) fetchCocktails(query);
        }
    });

    // Bir nechta proxy URL larni ketma-ket sinab ko'rish
    async function loadImageWithFallback(imgEl, originalUrl) {
        if (!originalUrl) {
            imgEl.src = 'https://placehold.co/300x200/0f3460/f0c040?text=No+Image';
            return;
        }

        const proxies = [
            // 1. To'g'ridan-to'g'ri
            originalUrl,
            // 2. wsrv.nl proxy
            `https://wsrv.nl/?url=${encodeURIComponent(originalUrl)}&w=400&h=300&fit=cover`,
            // 3. images.weserv.nl (wsrv.nl ning to'liq nomi)
            `https://images.weserv.nl/?url=${encodeURIComponent(originalUrl)}&w=400&h=300`,
            // 4. corsproxy.io
            `https://corsproxy.io/?${encodeURIComponent(originalUrl)}`,
        ];

        for (const proxyUrl of proxies) {
            const ok = await testImage(proxyUrl);
            if (ok) {
                imgEl.src = proxyUrl;
                return;
            }
        }

        imgEl.src = 'https://placehold.co/300x200/0f3460/f0c040?text=No+Image';
    }

    function testImage(url) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload  = () => resolve(true);
            img.onerror = () => resolve(false);
            img.src = url;
            // 5 soniyada timeout
            setTimeout(() => resolve(false), 5000);
        });
    }

    async function fetchCocktails(query) {
        cocktailRow.innerHTML = '';
        spinner.classList.remove('d-none');
        debugInfo.textContent = '';

        // API uchun bir nechta URL variantlar
        const apiUrls = [
            `https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`,
            `https://corsproxy.io/?${encodeURIComponent('https://www.thecocktaildb.com/api/json/v1/1/search.php?s=' + query)}`,
        ];

        let data = null;

        for (const url of apiUrls) {
            try {
                debugInfo.textContent = `Connecting to API...`;
                const response = await fetch(url);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                data = await response.json();
                debugInfo.textContent = '';
                break; // Muvaffaqiyatli bo'lsa chiqamiz
            } catch (err) {
                console.warn('API url failed:', url, err.message);
                data = null;
            }
        }

        spinner.classList.add('d-none');

        if (!data) {
            cocktailRow.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-danger">
                        ❌ API ga ulanib bo'lmadi. Internet aloqasini tekshiring va qayta urinib ko'ring.
                    </div>
                </div>`;
            return;
        }

        if (data.drinks && data.drinks.length > 0) {
            currentDrinks = data.drinks;

            data.drinks.forEach(drink => {
                const col = document.createElement('div');
                col.classList.add('col-sm-6', 'col-md-4', 'col-lg-3', 'mb-4');

                col.innerHTML = `
                    <div class="card h-100">
                        <img class="card-img-top" alt="${drink.strDrink}" style="height:200px;object-fit:cover;">
                        <div class="card-body d-flex flex-column">
                            <h5 class="card-title">${drink.strDrink}</h5>
                            <p class="card-text text-truncate flex-grow-1">
                                ${drink.strInstructions || 'No description available'}
                            </p>
                            <button class="btn btn-primary mt-2 view-btn" data-id="${drink.idDrink}">
                                View Details
                            </button>
                        </div>
                    </div>
                `;
                cocktailRow.appendChild(col);

                // Rasmni alohida yuklaymiz
                const imgEl = col.querySelector('img');
                loadImageWithFallback(imgEl, drink.strDrinkThumb);
            });

            document.querySelectorAll('.view-btn').forEach(btn => {
                btn.addEventListener('click', () => openModal(btn.dataset.id));
            });

        } else {
            cocktailRow.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-warning">No cocktails found. Try another search.</div>
                </div>`;
        }
    }

    function openModal(id) {
        const drink = currentDrinks.find(d => d.idDrink === id);
        if (!drink) return;

        const ingredients = [];
        for (let i = 1; i <= 15; i++) {
            const ing     = drink[`strIngredient${i}`];
            const measure = drink[`strMeasure${i}`];
            if (ing && ing.trim()) {
                ingredients.push(`${measure ? measure.trim() + ' ' : ''}${ing.trim()}`);
            }
        }

        document.getElementById('modalTitle').textContent = drink.strDrink;
        document.getElementById('modalBody').innerHTML = `
            <img class="modal-img" alt="${drink.strDrink}" id="modalImg">
            <p><strong style="color:#f0c040">Category:</strong> ${drink.strCategory || '—'}</p>
            <p><strong style="color:#f0c040">Glass:</strong> ${drink.strGlass || '—'}</p>
            <p><strong style="color:#f0c040">Alcoholic:</strong> ${drink.strAlcoholic || '—'}</p>
            <div class="mb-2">
                <strong style="color:#f0c040">Ingredients:</strong><br>
                ${ingredients.map(i => `<span class="ingredient-badge">${i}</span>`).join('')}
            </div>
            <p><strong style="color:#f0c040">Instructions:</strong><br>
                <span style="color:#ccc">${drink.strInstructions || 'No instructions available.'}</span>
            </p>
        `;
        detailModal.show();

        // Modal rasmini yuklash
        const modalImg = document.getElementById('modalImg');
        loadImageWithFallback(modalImg, drink.strDrinkThumb);
    }
});
