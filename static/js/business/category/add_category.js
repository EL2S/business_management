document.addEventListener("DOMContentLoaded", function () {
    const btn = document.getElementById("add-subcategory-btn");
    const subcategoryDiv = document.getElementById("subcategory");
    const subcategoryFieldSet = document.getElementById("subcategory-fieldset");
    subcategoryFieldSet.style.display = "none";

    // Lorsque le bouton est cliqué, on montre le fieldset
    btn.addEventListener("click", function (e) {
        e.preventDefault();

        // Afficher le fieldset contenant les sous-catégories
        subcategoryFieldSet.style.display = "block";

        // Créer un nouvel élément pour la sous-catégorie
        const newSubcategory = document.createElement("div");
        newSubcategory.classList.add("form-group", "mt-3", "clear-icon");

        // Ajouter un label et un champ de texte pour la sous-catégorie
        newSubcategory.innerHTML = `
            <label for="subcategory-name">Nom de la sous-catégorie</label>
            <div class="input-group-append">
                <input type="text" name="subcategory[]" class="form-control" autocomplete="off" required value="">
                <img src="/static/img/icons/bootstrap-icons-1.13.1/x-circle.svg" alt="Clear Icon" class="input-icon">
            </div>
        `;

        // Ajouter ce nouveau champ au conteneur
        subcategoryDiv.appendChild(newSubcategory);

        // Sélectionner l'input
        const inputField = newSubcategory.querySelector("input");

        // Sélectionner le bouton de suppression
        const clearButton = newSubcategory.querySelector(".input-icon");

        // Ajouter un événement pour supprimer le div lorsqu'on clique sur l'icône
        clearButton.addEventListener("click", function () {
            // Réinitialiser la valeur de l'input avant de supprimer
            inputField.value = "";  // Si nécessaire pour vider le champ

            // Supprimer entièrement le div parent
            newSubcategory.remove();

            // Vérifier si tous les champs ont été supprimés
            if (subcategoryDiv.children.length === 0) {
                subcategoryFieldSet.style.display = "none";  
            }
        });
    });
});
