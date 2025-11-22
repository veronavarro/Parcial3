// API base URL for OpenLibrary
const API_BASE_URL = 'https://openlibrary.org';

// DOM elements
const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const resultsContainer = document.getElementById('resultsContainer');
const loader = document.getElementById('loader');
const noResults = document.getElementById('noResults');
const bookModal = document.getElementById('bookModal');
const modalContent = document.getElementById('modalContent');

// Initialize Bootstrap modal
const modal = new bootstrap.Modal(bookModal);

// Event listener for search form submission
searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const query = searchInput.value.trim();

    // Validate input
    if (!query) {
        alert('Por favor, ingresa un término de búsqueda');
        return;
    }

    // Show loader and clear previous results
    loader.classList.remove('d-none');
    resultsContainer.innerHTML = '';
    noResults.classList.add('d-none');

    // Update title to show search results
    updateResultsTitle(true);

    try {
        // Search for books using OpenLibrary API
        const books = await searchBooks(query);

        if (books.length === 0) {
            // Show no results message
            loader.classList.add('d-none');
            noResults.classList.remove('d-none');
            return;
        }

        // Display search results
        displayResults(books);
    } catch (error) {
        console.error('Error al buscar libros:', error);
        alert('Ocurrió un error al buscar libros. Por favor, inténtalo de nuevo.');
    } finally {
        // Hide loader after results are loaded
        loader.classList.add('d-none');
    }
});

// Function to search books using OpenLibrary API
async function searchBooks(query) {
    try {
        // Using OpenLibrary search API
        const response = await fetch(`${API_BASE_URL}/search.json?q=${encodeURIComponent(query)}&limit=20`);

        if (!response.ok) {
            throw new Error(`Error en la búsqueda: ${response.status}`);
        }

        const data = await response.json();

        // Process the results
        const books = data.docs.map(book => {
            return {
                key: book.key,
                title: book.title,
                author: book.author_name ? book.author_name.join(', ') : 'Autor desconocido',
                year: book.first_publish_year || 'Año desconocido',
                coverId: book.cover_i || null,
                isbn: book.isbn ? book.isbn[0] : null,
                publishYear: book.first_publish_year || null
            };
        });

        return books;
    } catch (error) {
        console.error('Error al buscar libros:', error);
        throw error;
    }
}

// Function to display search results in a grid
function displayResults(books) {
    resultsContainer.innerHTML = '';

    books.forEach(book => {
        const bookCard = document.createElement('div');
        bookCard.className = 'col-lg-3 col-md-4 col-sm-6';

        // Construct cover URL or use default image
        const coverUrl = book.coverId
            ? `https://covers.openlibrary.org/b/id/${book.coverId}-M.jpg`
            : 'https://via.placeholder.com/200x300/cccccc/666666?text=Sin+Portada';

        bookCard.innerHTML = `
            <div class="card book-card h-100">
                <img src="${coverUrl}" class="card-img-top book-cover" alt="${book.title}"
                     onerror="this.src='https://via.placeholder.com/200x300/cccccc/666666?text=Sin+Portada'">
                <div class="card-body d-flex flex-column">
                    <h5 class="card-title book-title">${book.title}</h5>
                    <p class="card-text book-author">${book.author}</p>
                    <p class="card-text book-year">Año: ${book.year}</p>
                    <button class="btn btn-primary mt-auto" onclick="showBookDetails('${book.key.replace('/works/', '')}')">
                        Ver detalles
                    </button>
                </div>
            </div>
        `;

        resultsContainer.appendChild(bookCard);
    });
}

// Function to update the results title
function updateResultsTitle(isSearch) {
    const resultsTitle = document.getElementById('resultsTitle');
    if (isSearch) {
        resultsTitle.textContent = 'Resultados de Búsqueda';
    } else {
        resultsTitle.textContent = 'Libros Recomendados';
    }
}

// Function to show book details in modal
async function showBookDetails(workId) {
    try {
        // Fetch detailed book information using the work ID
        const bookDetails = await getBookDetails(workId);

        // Update modal content
        modalContent.innerHTML = `
            <div class="text-center">
                <img src="${bookDetails.coverUrl}" class="img-fluid modal-book-cover"
                     alt="${bookDetails.title}"
                     onerror="this.src='https://via.placeholder.com/300x400/cccccc/666666?text=Sin+Portada'">
                <h4 class="modal-book-title">${bookDetails.title}</h4>
            </div>
            <dl class="modal-book-details">
                <dt>Autor(es)</dt>
                <dd>${bookDetails.authors || 'N/A'}</dd>

                <dt>Año de Publicación</dt>
                <dd>${bookDetails.publishYear || 'N/A'}</dd>

                <dt>Número de Páginas</dt>
                <dd>${bookDetails.pageCount || 'N/A'}</dd>

                <dt>ISBN</dt>
                <dd>${bookDetails.isbn || 'N/A'}</dd>

                <dt>Temas</dt>
                <dd>${bookDetails.subjects.length > 0 ? bookDetails.subjects.join(', ') : 'N/A'}</dd>
            </dl>
        `;

        // Show the modal
        modal.show();
    } catch (error) {
        console.error('Error al obtener detalles del libro:', error);
        alert('Ocurrió un error al obtener los detalles del libro. Por favor, inténtalo de nuevo.');
    }
}

// Function to get detailed book information using the work ID
async function getBookDetails(workId) {
    try {
        // Fetch work details
        const workResponse = await fetch(`${API_BASE_URL}/works/${workId}.json`);

        if (!workResponse.ok) {
            throw new Error(`Error al obtener detalles del libro: ${workResponse.status}`);
        }

        const workData = await workResponse.json();

        // Get author details if available
        let authors = 'N/A';
        if (workData.authors && workData.authors.length > 0) {
            // We need to fetch each author's data to get their names
            const authorKeys = workData.authors.map(author => author.author.key);
            const authorNames = [];

            for (const authorKey of authorKeys) {
                try {
                    const authorResponse = await fetch(`${API_BASE_URL}${authorKey}.json`);
                    if (authorResponse.ok) {
                        const authorData = await authorResponse.json();
                        authorNames.push(authorData.name);
                    }
                } catch (error) {
                    console.error('Error al obtener datos del autor:', error);
                }
            }

            authors = authorNames.length > 0 ? authorNames.join(', ') : 'Autor(es) desconocido(s)';
        } else if (workData.author_name) {
            authors = workData.author_name.join(', ');
        }

        // Get cover URL
        const coverId = workData.cover_i || workData.covers?.[0];
        const coverUrl = coverId
            ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
            : 'https://via.placeholder.com/300x400/cccccc/666666?text=Sin+Portada';

        // Return processed book details
        return {
            title: workData.title || 'Título desconocido',
            authors: authors,
            publishYear: workData.first_publish_year || 'Año desconocido',
            pageCount: workData.number_of_pages_median || workData.pages || 'Desconocido',
            isbn: workData.isbn_10?.[0] || workData.isbn_13?.[0] || 'No disponible',
            subjects: workData.subjects?.slice(0, 10) || [], // Limit to first 10 subjects
            coverUrl: coverUrl
        };
    } catch (error) {
        console.error('Error al obtener detalles del libro:', error);
        throw error;
    }
}

// Function to load recommended books on page load
async function loadRecommendedBooks() {
    // Show loader while loading recommendations
    loader.classList.remove('d-none');
    resultsContainer.innerHTML = '';
    noResults.classList.add('d-none');

    try {
        // Search for popular books to show as recommendations
        const popularQuery = 'science fiction'; // Default recommendation query
        const recommendedBooks = await searchBooks(popularQuery);

        if (recommendedBooks.length > 0) {
            displayResults(recommendedBooks);
        } else {
            // If no recommendations found, try another popular category
            const fallbackQuery = 'bestsellers';
            const fallbackBooks = await searchBooks(fallbackQuery);
            displayResults(fallbackBooks);
        }
    } catch (error) {
        console.error('Error al cargar libros recomendados:', error);
        // Show an empty state message if recommendations fail to load
        resultsContainer.innerHTML = '<div class="col-12 text-center"><p>Error al cargar libros recomendados. Usa la búsqueda para encontrar libros.</p></div>';
    } finally {
        loader.classList.add('d-none');
    }
}

// Load recommended books when the page loads
document.addEventListener('DOMContentLoaded', () => {
    loadRecommendedBooks();
});

// Expose function to global scope for button onclick
window.showBookDetails = showBookDetails;