document.addEventListener("DOMContentLoaded", function () {
    const btn = document.getElementById("add-subcategory-btn");
    const subcategoryDiv = document.getElementById("subcategory");
    const subcategoryFieldSet = document.getElementById("subcategory-fieldset");
    const subcategorySetInput = document.getElementById("subcategory_set");
    const subcategoryCount = parseInt(subcategorySetInput.value);

    // Vérifier si des sous-catégories existent et ajuster l'affichage
    if (subcategoryCount > 0) {
        subcategoryFieldSet.style.display = "block"; // Afficher si des sous-catégories existent
    } else {
        subcategoryFieldSet.style.display = "none"; // Masquer si aucune sous-catégorie
    }
    // Lorsque le bouton est cliqué, on montre le fieldset
    btn.addEventListener("click", function (e) {
        e.preventDefault();
        subcategoryFieldSet.style.display = "block";

        // Créer un nouvel élément pour la sous-catégorie
        const newSubcategory = document.createElement("div");
        newSubcategory.classList.add("form-group", "mt-3", "clear-icon");

        // Ajouter un label et un champ de texte pour la sous-catégorie
        newSubcategory.innerHTML = `
            <label for="subcategory-name">Nom de la sous-catégorie</label>
            <div class="input-group-append">
                <input type="text" name="subcategory[]" class="form-control" autocomplete="off" required>
                <img src="/static/img/icons/bootstrap-icons-1.13.1/x-circle.svg" alt="Clear Icon" class="input-icon">
            </div>
        `;

        // Ajouter ce nouveau champ au conteneur
        subcategoryDiv.appendChild(newSubcategory);

        // Sélectionner le bouton de suppression et l'input
        const clearButton = newSubcategory.querySelector(".input-icon");  
        const inputField = newSubcategory.querySelector("input");

        // Ajouter un événement pour supprimer le div lorsqu'on clique sur l'icône
        clearButton.addEventListener("click", function () {
            inputField.value = ""; 
            newSubcategory.remove();
            // Vérifier si tous les champs ont été supprimés, y compris les cachés
            if (getVisibleChildren(subcategoryDiv).length === 0) {
                subcategoryFieldSet.style.display = "none";  
            }
        });
    });

    // Ajouter un événement de suppression pour les sous-catégories existantes
    const clearButtons = document.querySelectorAll('.input-icon');
    clearButtons.forEach(button => {
        button.addEventListener("click", function () {
            const subcategoryDiv = button.closest('.form-group');
            const subcategoryId = subcategoryDiv.getAttribute("data-id");
            const hiddenDeleteInput = subcategoryDiv.querySelector('input[type="hidden"]');
            const inputField = subcategoryDiv.querySelector('input[type="text"]');
            inputField.disabled = true;
            // Marquer la sous-catégorie comme supprimée
            hiddenDeleteInput.value = "1";
            subcategoryDiv.style.display = "none"; // Cacher visuellement

            // Vérifier si tous les champs ont été supprimés, y compris les cachés
            if (getVisibleChildren(subcategoryDiv.parentElement).length === 0) {
                subcategoryFieldSet.style.display = "none";  
            }
        });
    });

    // Fonction pour obtenir les enfants visibles (qui ne sont pas cachés)
    function getVisibleChildren(parent) {
        return Array.from(parent.children).filter(child => child.style.display !== "none");
    }

    // Vérifier si il y a des sous-catégories existantes et cacher le fieldset si aucune sous-catégorie visible
    if (getVisibleChildren(subcategoryDiv).length === 0) {
        subcategoryFieldSet.style.display = "none";
    }
});