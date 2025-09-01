from collections import defaultdict
from decimal import Decimal, InvalidOperation
from io import BytesIO
import os
from django.http import HttpResponse, JsonResponse
from django.shortcuts import render,redirect, get_object_or_404
from django.contrib.auth import authenticate,login, logout
from django.contrib.auth.decorators import login_required, permission_required
from django.utils import timezone
from django.contrib.auth.models import User, Group, Permission
import random
from django.contrib.contenttypes.models import ContentType
from django.db.models import Q, Sum, F, ExpressionWrapper, DecimalField
from django.views.decorators.csrf import csrf_exempt
import json
from django.conf import settings
from openpyxl import load_workbook
from business.models import AlertStock, Cart, CartItem, Category, Client, CustomerOrder, Expense, GlobalStock, OrderProduct, Product, ProductReturn, Sale, SaleItem, StockMovement, Store, StoreStock, SubCategory, UserStore
from django.utils.timezone import localtime
from django.db import transaction
from django.utils.timezone import now
from datetime import timedelta
from datetime import date, datetime
from django.db.models.functions import TruncMonth
from django.utils.dateformat import DateFormat
from django.utils.safestring import mark_safe
from django.utils.dateparse import parse_date
from openpyxl.styles import Alignment, numbers,Font
@login_required
def user_logout(request):
    logout(request)
    return redirect('login')

def user_login(request):
    context = {}
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        user = authenticate(request, username=username, password=password)
        if user is not None:
            user.last_login = timezone.now()
            user.save()
            login(request, user)
            if user.is_superuser:
                return redirect('view_user')
            else:
                user_permission_ids = user.user_permissions.values_list('id', flat=True)
                permissions = Permission.objects.filter(id__in=user_permission_ids, codename__startswith='view')
                group_permissions = Permission.objects.filter(group__user=user,codename__startswith='view').distinct()
                if permissions.exists():
                    perm = random.choice(permissions)
                    return redirect(perm.codename)
                elif group_permissions.exists():
                        perm = random.choice(group_permissions)
                        return redirect(perm.codename)
                else:
                    context['error_message'] = 'Aucune permission de vue trouvée.'
                    return render(request, 'login.html', context)
        else:
            context['error_message'] = 'Nom d\'utilisateur ou mot de passe incorrect'
            return render(request, 'login.html', context)
    return render(request, 'login.html',context)

@permission_required('auth.view_user', raise_exception=True)
def view_user(request):
    users = User.objects.all()
    users = users.order_by('-id')
    
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'users':users
    }
    return render(request, 'user/view_user.html', context)

@permission_required('auth.add_user', raise_exception=True)
def add_user(request):
    context = {}
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    groups = Group.objects.all()
    superapp_and_auth_content_types = ContentType.objects.filter(
        Q(app_label='business') | Q(app_label='auth', model='user')
    ).exclude(model__in=['subcategory','userstore','saleitem','cart','cartitem','client','orderproduct','alertstock'])

    permissions = Permission.objects.filter(content_type__in=superapp_and_auth_content_types).exclude(
        Q(content_type__app_label='business', content_type__model='salespos', codename__in=['add_salespos', 'change_salespos', 'delete_salespos']) |
        Q(content_type__app_label='business', content_type__model='dashboard', codename__in=['add_dashboard', 'change_dashboard', 'delete_dashboard']) |
        Q(content_type__app_label='business', content_type__model='storestock', codename__in=['add_storestock', 'change_storestock', 'delete_storestock']) |
        Q(content_type__app_label='business', content_type__model='globalstock', codename__in=['add_globalstock', 'change_globalstock', 'delete_globalstock']) 
    )
    stores = Store.objects.all().order_by('name')
    context.update({
        'first_name': first_name,
        'last_name': last_name,
        'stores': stores,
        'groups': groups,
        'permissions': permissions,
    })

    if request.method == 'POST':
        username = request.POST['username']
        first_name = request.POST['first_name']
        last_name = request.POST['last_name']
        email = request.POST['email']
        is_active = request.POST.get('is_active', False) == 'on'
        is_superuser = request.POST.get('is_superuser', False) == 'on'
        password = request.POST['password']
        confirm_password = request.POST['confirm_password']
        store = request.POST['store']
        if User.objects.filter(username=username).exists():
            context['error_message'] = 'Le nom d\'utilisateur existe déjà.'
            return render(request, 'user/add_user.html', context)
        
        if User.objects.filter(email=email).exists():
            context['error_message'] = 'L\'adresse e-mail existe déjà.'
            return render(request, 'user/add_user.html', context)

        if password != confirm_password:
            context['error_message'] = 'Les mots de passe ne correspondent pas.'
            return render(request, 'user/add_user.html', context)
        
        add_user = User.objects.create_user(username=username, password=password)
        add_user.is_staff = True
        add_user.is_active = is_active
        add_user.is_staff = is_superuser
        add_user.first_name = first_name
        add_user.last_name = last_name
        add_user.email = email
        add_user.save()
        aut_rem_options = request.POST.getlist('aut_rem')
        for permission_id in aut_rem_options:
            permission = Permission.objects.get(id=permission_id)
            add_user.user_permissions.add(permission)
        group_rem_options = request.POST.getlist('group_rem')
        for group_id in group_rem_options:
            group = Group.objects.get(id=group_id)
            add_user.groups.add(group)
        
        if store != '':
            UserStore.objects.create(
                store_id=store,
                user_id=add_user.id
            )
        return redirect('view_user')

    return render(request, 'user/add_user.html', context)

@permission_required('auth.change_user', raise_exception=True)
def change_user(request, user_id):
    old_user = get_object_or_404(User, id=user_id)
    userstore = None
    try:
        userstore = UserStore.objects.get(user_id=user_id)
        store_id = userstore.store_id
    except UserStore.DoesNotExist:
        store_id = ''
    
    superapp_and_auth_content_types = ContentType.objects.filter(
        Q(app_label='business') | Q(app_label='auth', model='user')
    ).exclude(model__in=['subcategory','userstore','saleitem','cart','cartitem','client','orderproduct','alertstock'])

    user_permissions = old_user.user_permissions.filter(content_type__in=superapp_and_auth_content_types)

    unassigned_permissions = Permission.objects.filter(content_type__in=superapp_and_auth_content_types).exclude(
        id__in=user_permissions.values_list('id', flat=True)
    ).exclude(
        Q(content_type__app_label='business', content_type__model='salespos', codename__in=['add_salespos', 'change_salespos', 'delete_salespos']) |
        Q(content_type__app_label='business', content_type__model='dashboard', codename__in=['add_dashboard', 'change_dashboard', 'delete_dashboard']) |
        Q(content_type__app_label='business', content_type__model='storestock', codename__in=['add_storestock', 'change_storestock', 'delete_storestock']) |
        Q(content_type__app_label='business', content_type__model='globalstock', codename__in=['add_globalstock', 'change_globalstock', 'delete_globalstock']) 
    )
    
    all_groups = Group.objects.all()
    user_groups = old_user.groups.all()
    unassigned_groups = all_groups.exclude(id__in=user_groups.values_list('id', flat=True))
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    stores = Store.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'user_permissions': user_permissions,
        'groups': unassigned_groups,
        'user_groups': user_groups,
        'permissions': unassigned_permissions,
        'user_change': old_user,
        'stores': stores,
        'store_id': store_id
    }
    if request.method == 'POST':
        username = request.POST['username']
        first_name = request.POST['first_name']
        last_name = request.POST['last_name']
        email = request.POST['email']
        is_active = request.POST.get('is_active', False) == 'on'
        is_superuser = request.POST.get('is_superuser', False) == 'on'
        store = request.POST['store']
        
        if old_user.username != username:
            if User.objects.filter(username=username).exists():
                context['error_message'] = 'Le nom d\'utilisateur existe déjà.'
                return render(request, 'user/change_user.html', context)
        
        if old_user.email != email:
            if User.objects.filter(email=email).exists():
                context['error_message'] = 'L\'adresse e-mail existe déjà.'
                return render(request, 'user/change_user.html', context)
        old_user.username = username
        old_user.first_name = first_name
        old_user.last_name = last_name
        old_user.email = email
        old_user.is_active = is_active
        old_user.is_superuser = is_superuser
        old_user.save()
        aut_rem_options = request.POST.getlist('aut_rem')
        for permission_id in aut_rem_options:
            permission = Permission.objects.get(id=permission_id)
            if permission in unassigned_permissions:
                old_user.user_permissions.add(permission)
        for permission in user_permissions:
            if str(permission.id) not in aut_rem_options:
                old_user.user_permissions.remove(permission)
        group_rem_options = request.POST.getlist('group_rem')
        for group_id in group_rem_options:
            group = Group.objects.get(id=group_id)
            if group in unassigned_groups:
                old_user.groups.add(group)
        for group in user_groups:
            if str(group.id) not in group_rem_options:
                old_user.groups.remove(group)
                
        if userstore:
            if store != '':
                userstore.store_id = int(store)
                userstore.save()
            else:
                userstore.delete()
        else:
            if store != '':
                UserStore.objects.create(
                    store_id=store,
                    user_id=old_user.id
                )

        return redirect('view_user')
    return render(request, "user/change_user.html", context)

@csrf_exempt
def change_password(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            user_id = data.get('user_id')
            new_password = data.get('password')

            if not user_id or not new_password:
                return JsonResponse({'error': 'ID utilisateur ou mot de passe manquant.'}, status=400)

            try:
                user = User.objects.get(id=user_id)
                user.set_password(new_password)
                user.save()
                return JsonResponse({'success': True})
            except User.DoesNotExist:
                return JsonResponse({'error': 'Utilisateur non trouvé.'}, status=404)
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@permission_required('auth.delete_user', raise_exception=True)
def delete_user(request, user_id):
    user = get_object_or_404(User, id=user_id)
    user.delete()
    return redirect('view_user')

@permission_required('business.view_globalstock', raise_exception=True)
def view_globalstock(request):
    globalstocks = GlobalStock.objects.all().order_by('product__name')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'globalstocks':globalstocks
    }
    return render(request, 'globalstock/view_globalstock.html', context)

@permission_required('business.view_store', raise_exception=True)
def view_store(request):
    stores = Store.objects.all()
    stores = stores.order_by('name')
    
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'stores':stores
    }
    return render(request, 'store/view_store.html', context)

@permission_required('business.add_store', raise_exception=True)
def add_store(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
    }
    if request.method == 'POST':
        name = request.POST['name'].strip().upper()
        location = request.POST['location']
        phone = request.POST['phone']
        email = request.POST['email']
        registration_number = request.POST['registration_number']
        if not name or not location:
            context['error_message'] = 'Le nom et l\'emplacement du magasin sont obligatoires.'
            return render(request, 'store/add_store.html', context)
        
        if Store.objects.filter(name=name).exists():
            context['error_message'] = 'Le magasin existe déjà.'
            return render(request, 'store/add_store.html', context)
        Store.objects.create(
            name=name,
            location=location,
            phone=phone,
            email=email,
            registration_number=registration_number
        )
        return redirect('view_store')
    return render(request, 'store/add_store.html', context)

@permission_required('business.change_store', raise_exception=True)
def change_store(request,store_id):
    store = get_object_or_404(Store, id=store_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'store':store
    }
    if request.method == 'POST':
        name = request.POST['name'].strip().upper()
        location = request.POST['location']
        phone = request.POST['phone']
        email = request.POST['email']
        registration_number = request.POST['registration_number']
        if not name or not location:
            context['error_message'] = 'Le nom et l\'emplacement du magasin sont obligatoires.'
            return render(request, 'store/change_store.html', context)
        
        if Store.objects.filter(name=name).exclude(id=store_id).exists():
            context['error_message'] = 'Le magasin existe déjà.'
            return render(request, 'store/change_store.html', context)
        store.name = name
        store.location =location
        store.phone =phone
        store.email =email
        store.registration_number =registration_number
        store.save()
        return redirect('view_store')
    return render(request, 'store/change_store.html', context)

@permission_required('business.delete_store', raise_exception=True)
def delete_store(request,store_id):
    store = get_object_or_404(Store, id=store_id)
    store.delete()
    return redirect('view_store')

@permission_required('business.view_category', raise_exception=True)
def view_category(request):
    categories = Category.objects.all()
    categories = categories.order_by('name')
    
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'categories':categories
    }
    return render(request, 'category/view_category.html', context)

@permission_required('business.add_category', raise_exception=True)
def add_category(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
    }

    if request.method == 'POST':
        name = request.POST['name'].strip().upper()
        subcategories = request.POST.getlist('subcategory[]')  # Liste des sous-catégories envoyées

        # Vérification du nom de la catégorie
        if not name:
            context['error_message'] = 'Le nom de la catégorie est obligatoire.'
            return render(request, 'category/add_category.html', context)
        
        if Category.objects.filter(name=name).exists():
            context['error_message'] = 'La catégorie existe déjà.'
            return render(request, 'category/add_category.html', context)

        # Création de la catégorie
        category = Category.objects.create(name=name)

        # Création des sous-catégories associées à la catégorie
        for subcategory_name in subcategories:
            subcategory_name = subcategory_name.strip().upper()
            if subcategory_name:  # On ne crée la sous-catégorie que si elle n'est pas vide
                # Vérification si la sous-catégorie existe déjà pour éviter les doublons
                if SubCategory.objects.filter(name=subcategory_name, category=category).exists():
                    continue  # Si elle existe, on passe à la suivante
                # Création de la sous-catégorie
                SubCategory.objects.create(name=subcategory_name, category=category)

        return redirect('view_category')

    return render(request, 'category/add_category.html', context)

@permission_required('business.change_category', raise_exception=True)
def change_category(request, category_id):
    category = get_object_or_404(Category, id=category_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()

    context = {
        'first_name': first_name,
        'last_name': last_name,
        'category': category
    }

    if request.method == 'POST':
        name = request.POST['name'].strip().upper()
        subcategories = request.POST.getlist('subcategory[]')  # Liste des sous-catégories envoyées

        if not name:
            context['error_message'] = 'Le nom de la catégorie est obligatoire.'
            return render(request, 'category/change_category.html', context)

        if Category.objects.filter(name=name).exclude(id=category_id).exists():
            context['error_message'] = 'La catégorie existe déjà.'
            return render(request, 'category/change_category.html', context)

        # Mise à jour du nom de la catégorie
        category.name = name
        category.save()

        # Gestion des sous-catégories
        # Récupérer les sous-catégories actuelles de la catégorie
        current_subcategories = set(category.subcategory_set.values_list('id', flat=True))

        # Ajouter ou mettre à jour les sous-catégories
        new_subcategories = set()
        for subcategory_name in subcategories:
            subcategory_name = subcategory_name.strip().upper()
            if subcategory_name:  # S'assurer qu'il y a un nom de sous-catégorie
                subcategory, created = SubCategory.objects.get_or_create(name=subcategory_name, category=category)
                new_subcategories.add(subcategory.id)

        # Supprimer les sous-catégories qui n'ont pas été envoyées
        subcategories_to_delete = current_subcategories - new_subcategories
        if subcategories_to_delete:
            SubCategory.objects.filter(id__in=subcategories_to_delete).delete()

        return redirect('view_category')

    return render(request, 'category/change_category.html', context)

@permission_required('business.delete_category', raise_exception=True)
def delete_category(request,category_id):
    category = get_object_or_404(Category, id=category_id)
    category.delete()
    return redirect('view_category')

@permission_required('business.view_category', raise_exception=True)
def view_product(request):
    products = Product.objects.all()
    products = products.order_by('name')
    
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'products':products
    }
    return render(request, 'product/view_product.html', context)

@permission_required('superapp.add_product', raise_exception=True)
def add_product(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    categories = Category.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'categories':categories,
    }

    if request.method == 'POST':
        designation = request.POST['designation'].strip().upper()
        brand = request.POST['brand']
        category = request.POST['category']
        barcode = request.POST['barcode']
        subcategory = request.POST['subcategory']
        
        # Récupérer l'image envoyée dans le formulaire
        image = request.FILES.get('image')

        if not image:
            context['error_message'] = 'Veuillez sélectionner une photo.'
            return render(request, 'product/add_product.html', context)

        if Product.objects.filter(barcode=barcode).exists():
            context['error_message'] = 'Le produit existe déjà.'
            return render(request, 'product/add_product.html', context)
        
        product = Product.objects.create(
            name=designation,
            subcategory_id=subcategory,
            brand=brand,
            category_id=category,
            barcode=barcode,
            image=''  
        )
        file_name = f"{barcode}.png"  
        photo_path = os.path.join('img', 'products', file_name)

        # Sauvegarder l'image dans le dossier statique
        with open(os.path.join(settings.BASE_DIR, 'media', 'img', 'products', file_name), 'wb') as f:
            for chunk in image.chunks():
                f.write(chunk)
                
        product.image = photo_path
        product.save()
        OrderProduct.objects.create(
            name=designation
        )
        return redirect('view_product')
    return render(request, 'product/add_product.html', context)

@permission_required('superapp.change_product', raise_exception=True)
def change_product(request, product_id):
    product = get_object_or_404(Product, id=product_id)
    old_name = product.name
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    categories = Category.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'product': product,
        'categories':categories
    }
    
    if request.method == 'POST':
        designation = request.POST['designation'].strip().upper()
        brand = request.POST['brand']
        category = request.POST['category']
        barcode = request.POST['barcode']
        subcategory = request.POST['subcategory']
        
        if Product.objects.filter(barcode=barcode).exclude(id=product_id).exists():
            context['error_message'] = 'Le produit existe déjà.'
            return render(request, 'product/change_product.html', context)
        
        # Récupérer l'image envoyée dans le formulaire
        image = request.FILES.get('image')
        
        product.name = designation
        product.brand = brand
        product.category_id = category
        product.barcode = barcode
        product.subcategory_id = subcategory
        
        if image:
            # Supprimer l'ancienne image si elle existe
            if product.image:
                old_image_path = os.path.join(settings.BASE_DIR, 'media', product.image)
                if os.path.exists(old_image_path):
                    os.remove(old_image_path)

            # Créer un chemin de fichier basé sur le barcode pour l'image
            file_name = f"{barcode}.png"  # Ajouter un timestamp pour garantir l'unicité du nom
            photo_path = os.path.join('img', 'products', file_name)

            # Sauvegarder l'image dans le dossier statique
            with open(os.path.join(settings.BASE_DIR, 'media', 'img', 'products', file_name), 'wb') as f:
                for chunk in image.chunks():
                    f.write(chunk)

            # Mise à jour du chemin de l'image dans la base de données
            product.image = photo_path
        product.save()
        orderproduct = OrderProduct.objects.filter(name=old_name).first()
        if orderproduct:
            orderproduct.name = designation
            orderproduct.save()
        else:
            OrderProduct.objects.create(
                name=designation
            )
        return redirect('view_product')
    return render(request, 'product/change_product.html', context)

@permission_required('superapp.delete_product', raise_exception=True)
def delete_product(request,product_id):
    product = get_object_or_404(Product, id=product_id)
    if product.image:
        image_path = os.path.join(settings.BASE_DIR, 'static', product.image)
        if os.path.exists(image_path):
            os.remove(image_path)  # Supprimer l'image du serveur
    product.delete()
    return redirect('view_product')

@csrf_exempt
def get_subcategory_info(request):
    if request.method == "POST":
        data = json.loads(request.body)
        category = data.get('category', '')
        subcategories = SubCategory.objects.filter(category_id=category).values('id', 'name')
        return JsonResponse(list(subcategories), safe=False)
    

@permission_required('business.view_category', raise_exception=True)
def view_storestock(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        storestocks = StoreStock.objects.all().order_by('store__name')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            storestocks = StoreStock.objects.filter(store=store).order_by('store__name')
        except UserStore.DoesNotExist:
            storestocks = StoreStock.objects.all().order_by('store__name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'storestocks':storestocks
    }
    return render(request, 'storestock/view_storestock.html', context)

@permission_required('business.view_stockmovement', raise_exception=True)
def view_stockmovement(request):
    stockmovements = StockMovement.objects.all().order_by('-id')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'stockmovements':stockmovements
    }
    return render(request, 'stockmovement/view_stockmovement.html', context)

def parse_decimal(value):
    if not value:
        return None
    try:
        cleaned_value = value.replace('\xa0', '').replace(' ', '').replace(',', '.').strip()
        return Decimal(cleaned_value) if cleaned_value else None
    except (InvalidOperation, AttributeError):
        return None
    
@permission_required('business.add_stockmovement', raise_exception=True)
def add_stockmovement(request):
    products = Product.objects.all().order_by('name')
    stores = Store.objects.all().order_by('name')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()

    context = {
        'first_name': first_name,
        'last_name': last_name,
        'products': products,
        'stores': stores
    }

    if request.method == 'POST':
        product = request.POST['product']
        movement_type = request.POST['movement_type']
        date = request.POST['date']

        try:
            quantity = int(request.POST['quantity'])
        except ValueError:
            context['error_message'] = "Erreur : La quantité doit être un nombre entier valide."
            return render(request, 'stockmovement/add_stockmovement.html', context)

        # Vérifie l'existence du mouvement
        if StockMovement.objects.filter(date=date, product_id=product, movement_type=movement_type).exists():
            context['error_message'] = 'Ce mouvement logistique existe déjà.'
            return render(request, 'stockmovement/add_stockmovement.html', context)

        if movement_type == "Entrée":
            try:
                stock_alert = int(request.POST['stock_alert'])
            except ValueError:
                context['error_message'] = "Erreur : Le seuil d'alerte doit être un nombre entier valide."
                return render(request, 'stockmovement/add_stockmovement.html', context)

            purchase_price = parse_decimal(request.POST['purchase_price'])
            transport_cost = parse_decimal(request.POST['transport_cost'])
            customs_duty = parse_decimal(request.POST['customs_duty'])
            selling_price = parse_decimal(request.POST['selling_price'])
            
            if selling_price is None or customs_duty is None or transport_cost is None or purchase_price is None:
                context['error_message'] = "Erreur : Veuillez saisir un prix d'achat et une taxe valides."
                return render(request, 'stockmovement/add_stockmovement.html', context)
            
            globalstock = GlobalStock.objects.create(
                product_id=product,
                quantity=quantity,
                stock_in=quantity,
                stock_out=0,
                stock_alert=stock_alert,
                purchase_price=purchase_price,
                transport_cost=transport_cost,
                customs_duty=customs_duty,
                date=date,
                selling_price=selling_price,
            )
            globalstock.save()
            StockMovement.objects.create(
                product_id=product,
                quantity=quantity,
                movement_type=movement_type,
                store_id='',
                stock_alert=stock_alert,
                purchase_price=purchase_price,
                transport_cost=transport_cost,
                customs_duty=customs_duty,
                date=date,
                selling_price=selling_price,
                globalstock=globalstock
            )
        else:
            store = request.POST.get('store')
            existing_globalstock = GlobalStock.objects.filter(product_id=product, quantity__gt=0).order_by('date').first()
            
            if not existing_globalstock:
                context['error_message'] = "Erreur : Aucune entrée de stock trouvée pour ce produit"
                return render(request, 'stockmovement/add_stockmovement.html', context)
            
            if quantity > existing_globalstock.quantity:
                context['error_message'] = "Erreur : La quantité demandée dépasse le stock global disponible."
                return render(request, 'stockmovement/add_stockmovement.html', context)
            
            stock_alert = existing_globalstock.stock_alert
            purchase_price = existing_globalstock.purchase_price
            selling_price = existing_globalstock.selling_price
            transport_cost = existing_globalstock.transport_cost
            customs_duty = existing_globalstock.customs_duty
            if store:
                total_unit_cost = customs_duty + transport_cost + purchase_price
                storestock = StoreStock.objects.create(
                    date=date,
                    product_id=product,
                    quantity=quantity,
                    store_id=store,
                    stock_in=quantity,
                    stock_out=0,
                    stock_alert=stock_alert,
                    selling_price=selling_price,
                    total_unit_cost=total_unit_cost
                )
                storestock.save()
                StockMovement.objects.create(
                    product_id=product,
                    quantity=quantity,
                    movement_type=movement_type,
                    store_id=store,
                    stock_alert=stock_alert,
                    purchase_price=purchase_price,
                    transport_cost=transport_cost,
                    customs_duty=customs_duty,
                    date=date,
                    selling_price=selling_price,
                    storestock=storestock,
                    globalstock=existing_globalstock
                )
                existing_globalstock.stock_out = existing_globalstock.stock_out + quantity
                existing_globalstock.quantity = existing_globalstock.stock_in - existing_globalstock.stock_out
                existing_globalstock.save()
                alertstock(request)
        return redirect('view_stockmovement')

    return render(request, 'stockmovement/add_stockmovement.html', context)

@permission_required('business.change_stockmovement', raise_exception=True)
def change_stockmovement(request,stockmovement_id):
    stockmovement = get_object_or_404(StockMovement, id=stockmovement_id)
    products = Product.objects.all().order_by('name')
    stores = Store.objects.all().order_by('name')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'stockmovement':stockmovement,
        'products':products,
        'stores':stores
    }
    if request.method == 'POST':
        product = request.POST['product']
        movement_type = request.POST['movement_type']
        date = request.POST['date']

        try:
            quantity = int(request.POST['quantity'])
        except ValueError:
            context['error_message'] = "Erreur : La quantité doit être un nombre entier valide."
            return render(request, 'stockmovement/change_stockmovement.html', context)

        # Vérifie l'existence du mouvement
        if StockMovement.objects.filter(date=date, product_id=product, movement_type=movement_type).exclude(id=stockmovement_id).exists():
            context['error_message'] = 'Ce mouvement logistique existe déjà.'
            return render(request, 'stockmovement/change_stockmovement.html', context)
        
        if movement_type == "Entrée":
            try:
                stock_alert = int(request.POST['stock_alert'])
            except ValueError:
                context['error_message'] = "Erreur : Le seuil d'alerte doit être un nombre entier valide."
                return render(request, 'stockmovement/change_stockmovement.html', context)

            purchase_price = parse_decimal(request.POST['purchase_price'])
            transport_cost = parse_decimal(request.POST['transport_cost'])
            customs_duty = parse_decimal(request.POST['customs_duty'])
            selling_price = parse_decimal(request.POST['selling_price'])

            if selling_price is None or customs_duty is None or transport_cost is None or purchase_price is None:
                context['error_message'] = "Erreur : Veuillez saisir un prix d'achat et une taxe valides."
                return render(request, 'stockmovement/change_stockmovement.html', context)
            existing_globalstock = GlobalStock.objects.filter(product_id=product,date=stockmovement.date,id=stockmovement.globalstock_id).first()
            existing_stock_in = existing_globalstock.stock_in
            existing_stock_out = existing_globalstock.stock_out
            existing_stock_in = existing_stock_in - stockmovement.quantity + quantity
            if existing_stock_in < existing_stock_out:
                context['error_message'] = "Erreur : La quantité demandée doit dépasse la quantité du stock magasin disponible."
                return render(request, 'stockmovement/change_stockmovement.html', context)
                
            stockmovement.product_id=product
            stockmovement.quantity=quantity
            stockmovement.movement_type=movement_type
            stockmovement.stock_alert=stock_alert
            stockmovement.purchase_price=purchase_price
            stockmovement.transport_cost=transport_cost
            stockmovement.customs_duty=customs_duty
            stockmovement.selling_price=selling_price
            stockmovement.date=date
            stockmovement.save()
            
            existing_globalstock.stock_in = existing_stock_in
            existing_globalstock.quantity = existing_stock_in - existing_stock_out
            existing_globalstock.save()
        else:
                store = request.POST.get('store')
                existing_globalstock = GlobalStock.objects.filter(product_id=product, id=stockmovement.globalstock_id).order_by('date').first()
                
                if not existing_globalstock:
                    context['error_message'] = "Erreur : Aucune entrée de stock trouvée pour ce produit"
                    return render(request, 'stockmovement/change_stockmovement.html', context)
                
                if quantity > existing_globalstock.quantity:
                    context['error_message'] = "Erreur : La quantité demandée dépasse le stock global disponible."
                    return render(request, 'stockmovement/change_stockmovement.html', context)
                
                stock_alert = existing_globalstock.stock_alert
                purchase_price = existing_globalstock.purchase_price
                selling_price = existing_globalstock.selling_price
                transport_cost = existing_globalstock.transport_cost
                customs_duty = existing_globalstock.customs_duty
                if store:
                    existing_storestock = StoreStock.objects.filter(product_id=product, id=stockmovement.storestock_id, date=stockmovement.date,store_id=store).first()
                    existing_storestock.stock_in += quantity - stockmovement.quantity
                    existing_storestock.quantity = existing_storestock.stock_in - existing_storestock.stock_out
                    total_unit_cost = customs_duty + transport_cost + purchase_price
                    existing_storestock.total_unit_cost = total_unit_cost
                    existing_storestock.save()
                    
                    existing_globalstock.stock_out += quantity - stockmovement.quantity
                    existing_globalstock.quantity = existing_globalstock.stock_in - existing_globalstock.stock_out
                    existing_globalstock.save()
                    
                    stockmovement.product_id=product
                    stockmovement.quantity=quantity
                    stockmovement.movement_type=movement_type
                    stockmovement.stock_alert=stock_alert
                    stockmovement.purchase_price=purchase_price
                    stockmovement.transport_cost=transport_cost
                    stockmovement.customs_duty=customs_duty
                    stockmovement.selling_price=selling_price
                    stockmovement.date=date
                    stockmovement.save()
                    alertstock(request)
        return redirect('view_stockmovement')
    return render(request, 'stockmovement/change_stockmovement.html', context)

@csrf_exempt
def getstockalert(request):
    if request.method == "POST":
        data = json.loads(request.body)
        product = data.get('product', '')
        movement_type = data.get('movement_type', '')
        store = data.get('store', '')
        stock_alert = ""
        if movement_type == "Entrée":
            globalstock = GlobalStock.objects.filter(product_id=product,quantity__gt=0).order_by('date').first()
            if globalstock:
                stock_alert = globalstock.stock_alert
        else:
            storestock = StoreStock.objects.filter(product_id=product,store_id=store,quantity__gt=0).order_by('date').first()
            if storestock:
                stock_alert = storestock.stock_alert
        return JsonResponse({'stock_alert':stock_alert}, safe=False)

@permission_required('business.view_salespos', raise_exception=True)
def view_salespos(request):
    categories = Category.objects.all().order_by('name')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'categories':categories
    }
    return render(request, 'salespos/view_salespos.html', context)

csrf_exempt
def setSubCategorie(request,category_id):
    try:
        categories = SubCategory.objects.filter(category_id=category_id).order_by('name')
        if not categories.exists():
            return JsonResponse({'error': 'Aucun sous-catégorie trouvé pour cette catégories.'}, status=404)
        
        data = list(categories.values('id','name'))
        return JsonResponse(data, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def loadProducts(request, category_id, subcategory_id):
    try:
        current_user = request.user
        userstore = None
        data = []
        try:
            userstore = UserStore.objects.get(user_id=current_user.id)
            store_id = userstore.store_id
        except UserStore.DoesNotExist:
            return JsonResponse(data, safe=False)
        
        products = Product.objects.filter(category_id=category_id, subcategory_id=subcategory_id)
        
        for product in products:
            if userstore:
                storestock = StoreStock.objects.filter(product_id=product.id,store_id=store_id,quantity__gt=0).order_by('date').first()
                if storestock:
                    data.append(
                        {
                            'id' : product.id,
                            'name' : product.name,
                            'barcode' : product.barcode,
                            'selling_price' : storestock.selling_price,
                            'image' : product.image,
                            'quantity' : storestock.quantity,
                            'stock_alert': storestock.stock_alert
                        }
                    )
        return JsonResponse({'products' : data}, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def add_to_cart(request, product_id, quantity, selling_price):
    try:
        current_user = request.user
        try:
            userstore = UserStore.objects.get(user_id=current_user.id)
            store_id = userstore.store_id
            product = get_object_or_404(Product, id=product_id)
            carts = Cart.objects.all()
            cart = carts.first()
            quantity = int(quantity)
            cart_total = 0

            unit_price = selling_price
            total_price = unit_price * Decimal(quantity)

            if not cart:
                # Créer un nouveau panier si aucun n'existe
                created_cart = Cart.objects.create(store_id=store_id, created_by=current_user)
                created_item = CartItem.objects.create(
                    cart=created_cart,
                    product=product,
                    quantity=quantity,
                    selling_price=unit_price,
                    total_price=total_price
                )
                created_item.save()

                # Mettre à jour les totaux du panier
                created_cart.total_amount = sum(item.total_price for item in CartItem.objects.filter(cart=created_cart))
                discount = Decimal(created_cart.discount) if created_cart.discount else Decimal('0')
                created_cart.total = created_cart.total_amount - discount
                created_cart.save()
                cart_total = created_cart.total
                # On récupère le dernier enregistrement de vente
                sales = Sale.objects.exclude(reference__isnull=True).exclude(reference__exact='').order_by('-id')
                sale = sales.first()

                # On récupère la date actuelle ou celle d’un objet (ex: created_cart)
                now = created_cart.created_at
                year_suffix = now.strftime('%y')  # deux derniers chiffres de l'année
                month = now.strftime('%m')        # mois sur deux chiffres

                if sale:
                    # Extraire la dernière référence
                    last_reference = sale.reference  # ex: '0012/05/25'
                    last_number_str, last_month, last_year = last_reference.split('/')

                    # Si même mois et même année, on incrémente le numéro
                    if last_month == month and last_year == year_suffix:
                        new_number = int(last_number_str) + 1
                    else:
                        new_number = 1
                else:
                    new_number = 1
                reference = f'{new_number:04d}/{month}/{year_suffix}'
                created_cart.reference=reference
                created_cart.save()
            else:
                # Mettre à jour le panier existant
                existing_item = CartItem.objects.filter(cart=cart, product=product).first()

                if existing_item:
                    existing_item.quantity += quantity
                    existing_item.total_price = existing_item.quantity * unit_price
                    existing_item.save()
                else:
                    CartItem.objects.create(
                        cart=cart,
                        product=product,
                        quantity=quantity,
                        selling_price=unit_price,
                        total_price=total_price
                    )

                cart.total_amount = sum(item.total_price for item in CartItem.objects.filter(cart=cart))
                discount = Decimal(cart.discount) if cart.discount else Decimal('0')
                cart.total = cart.total_amount - discount
                cart.save()
                cart_total = cart.total

        except UserStore.DoesNotExist:
            return JsonResponse({'error': 'Aucun magasin trouvé pour cet utilisateur.'}, status=403)

        return JsonResponse({'message': 'Produit ajouté au panier avec succès !', 'cart_total': float(cart_total)}, status=200)

    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def get_cart_view(request):
    # Supposons que chaque session ou utilisateur a une seule cart active
    # À adapter selon ta logique métier (ex: session, user, etc.)
    cart = Cart.objects.order_by('-created_at').first()
    if not cart:
        return JsonResponse({'items': [], 'date': '', 'time': '', 'client': None,'discount':''})
    discount = cart.discount
    total_amount = cart.total_amount
    total = cart.total
    items_data = []
    items = CartItem.objects.filter(cart=cart)
    for item in items:
        items_data.append({
            'id': item.id,
            'quantity': item.quantity,
            'designation': item.product.name if item.product else 'Produit inconnu',
            'total_price': f"{item.total_price:.2f}".replace('.', ',')
        })

    local_dt = localtime(cart.created_at)
    response_data = {
        'date': local_dt.strftime('%d/%m/%Y'),
        'time': local_dt.strftime('%H:%M'),
        'items': items_data,
        'discount':discount,
        'total_amount':total_amount,
        'total':total,
        'viewMode':cart.viewMode
    }

    return JsonResponse(response_data)

@csrf_exempt
def fetchViewMode(request):
    if request.method == 'GET':
        cart = Cart.objects.last()

        if not cart:
            return JsonResponse({'error': 'Aucun panier actif trouvé.'}, status=404)
        cart.viewMode = 'Facture'
        cart.save()
        return JsonResponse({
            'message': 'Le panier a été validé avec succès.',
        })

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def apply_discount(request):
    try:
        discount_str = request.GET.get('discount')
        if discount_str is None:
            return JsonResponse({'success': False, 'error': 'Remise non fournie.'})

        try:
            discount = round(Decimal(discount_str), 2)
        except InvalidOperation:
            return JsonResponse({'success': False, 'error': 'Remise invalide.'})

        cart = Cart.objects.last()
        if cart:
            cart.discount = discount
            cart.total = cart.total_amount - cart.discount
            cart.save()
            return JsonResponse({'success': True})
        else:
            return JsonResponse({'success': False, 'error': 'Aucun panier trouvé.'})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})

@csrf_exempt
def new_order(request):
    try:
        cart = Cart.objects.last()
        
        if cart:
            items = CartItem.objects.filter(cart=cart)
            items.delete()
            cart.delete()

        return JsonResponse({"success": True, "message": "Panier vidé et stock restauré, vous pouvez commencer une nouvelle commande."})
    
    except Exception as e:
        return JsonResponse({"success": False, "message": str(e)})

@csrf_exempt
def get_last_cart(request):
    current_user = request.user
    userstore = UserStore.objects.get(user_id=current_user.id)
    store = Store.objects.get(id=userstore.store_id)
        
    last_cart = Cart.objects.last()
    if not last_cart:
        return JsonResponse({'error': 'No cart found'}, status=404)

    cart_items = CartItem.objects.filter(cart=last_cart)
    data = {
        'store': {
            'name': store.name if store else '',
            'location': store.location if store else '',
            'phone': store.phone if store else '',
            'email': store.email if store else '',
            'registration_number': store.registration_number if store else '',
        },
        'cart': {
            'reference': last_cart.reference,
            'total_amount': float(last_cart.total_amount),
            'discount': float(last_cart.discount),
            'total': float(last_cart.total),
            'created_at': last_cart.created_at.strftime('%d/%m/%Y à %HH%M'),
        },
        'items': [
            {
                'id': item.id,
                'product_name': item.product.name,
                'quantity': item.quantity,
                'unit_price': float(item.selling_price),
                'total_price': float(item.total_price),
            } for item in cart_items
        ]
    }
    return JsonResponse(data)

@csrf_exempt
def new_invoice(request):
    try:
        cart = Cart.objects.last()
        if not cart:
            return JsonResponse({"success": False, "message": "Aucun panier trouvé."})
        
        current_user = request.user
        userstore = UserStore.objects.get(user=current_user)
        store = userstore.store

        amount_paid_str = request.GET.get('amount_paid')
        if not amount_paid_str:
            return JsonResponse({'success': False, 'error': 'Montant payé non fourni.'})

        try:
            amount_paid = round(Decimal(amount_paid_str), 2)
        except InvalidOperation:
            return JsonResponse({'success': False, 'error': 'Montant payé invalide.'})

        with transaction.atomic():
            # Création de la vente
            sale = Sale.objects.create(
                store=store,
                created_by=cart.created_by,
                total_amount=cart.total_amount,
                discount=cart.discount,
                total=cart.total,
                reference=cart.reference,
                amount_paid=amount_paid,
                is_fully_paid=(amount_paid >= cart.total),
                created_at=cart.created_at
            )

            items = CartItem.objects.filter(cart=cart)
            for item in items:
                product = item.product
                quantity = item.quantity
                total_price = item.total_price
                selling_price = item.selling_price

                # Mise à jour du stock magasin
                storestock = StoreStock.objects.filter(product=product, store=store, quantity__gt=0).order_by('date').first()
                if storestock:
                    storestock.stock_out += quantity
                    storestock.quantity = storestock.stock_in - storestock.stock_out
                    storestock.save()
                else:
                    return JsonResponse({'success': False, 'error': f'Stock insuffisant pour le produit {product.name}.'})

                # Enregistrement de la vente
                SaleItem.objects.create(
                    storestock=storestock,
                    sale=sale,
                    product=product,
                    quantity=quantity,
                    total_price=total_price,
                    selling_price=selling_price,
                    profit=selling_price - storestock.total_unit_cost
                )
            cart.delete()
            # Optionnel : Générer les alertes de stock faible
            alertstock(request)

        return JsonResponse({
            "success": True,
            "message": "Vente enregistrée avec succès. Panier vidé et stock mis à jour."
        })

    except Exception as e:
        return JsonResponse({"success": False, "message": f"Erreur : {str(e)}"})

def update_cart_totals(cart):
    items = cart.cartitem_set.all()
    if not items.exists():
        cart.delete()
    else:
        total_amount = sum(item.quantity * item.selling_price for item in items)
        cart.total_amount = total_amount
        cart.total = total_amount - cart.discount
        cart.save()

@csrf_exempt
def increase_quantity(request, item_id):
    try:
        item = CartItem.objects.get(id=item_id)
        current_user = request.user
        userstore = None
        data = []
        try:
            userstore = UserStore.objects.get(user_id=current_user.id)
            store_id = userstore.store_id
        except UserStore.DoesNotExist:
            return JsonResponse(data, safe=False)
        
        if item.product:
            product = item.product
            storestock = StoreStock.objects.filter(product_id=product.id,store_id=store_id,quantity__gt=0).order_by('date').first()
            item_quantity = item.quantity + 1
            if storestock.quantity < item_quantity:
                return JsonResponse({'success': False, 'error': 'Erreur quantité trop élevée'})
        item.quantity += 1
        item.total_price = item.quantity * item.selling_price
        item.save()
        update_cart_totals(item.cart)
        return JsonResponse({'success': True})
    except CartItem.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Erreur lors de l’augmentation.'})

@csrf_exempt
def decrease_quantity(request, item_id):
    try:
        item = CartItem.objects.get(id=item_id)
        cart = item.cart
        if item.quantity > 1:
            item.quantity -= 1
            item.total_price = item.quantity * item.selling_price
            item.save()
        else:
            item.delete()
        update_cart_totals(cart)
        return JsonResponse({'success': True})
    except CartItem.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Erreur lors de la diminution.'})

@csrf_exempt
def delete_item(request, item_id):
    try:
        item = CartItem.objects.get(id=item_id)
        cart = item.cart
        item.delete()
        update_cart_totals(cart)
        return JsonResponse({'success': True})
    except CartItem.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Erreur lors de la suppression.'})

@permission_required('business.view_sale', raise_exception=True)
def view_sale(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    payment_status = request.POST.get('payment_status')

    if current_user.is_superuser:
        sales = Sale.objects.all()
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            sales = Sale.objects.filter(store=store)
        except UserStore.DoesNotExist:
            sales = Sale.objects.all()

    # Appliquer le filtre si une option est sélectionnée
    if payment_status == 'fully_paid':
        sales = sales.filter(is_fully_paid=True)
    elif payment_status == 'partially_paid':
        sales = sales.filter(is_fully_paid=False).exclude(amount_paid=0)
    elif payment_status == 'unpaid':
        sales = sales.filter(amount_paid=0)

    sales = sales.order_by('-id')

    context = {
        'first_name': first_name,
        'last_name': last_name,
        'sales': sales,
        'selected_status': payment_status,  # pour garder la sélection dans le formulaire
    }
    return render(request, 'sale/view_sale.html', context)


@permission_required('business.view_sale', raise_exception=True)
def view_saleitem(request,sale_id):
    items = SaleItem.objects.filter(sale_id=sale_id).order_by('product__name')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'items':items
    }
    return render(request, 'sale/view_saleitem.html', context)

@permission_required('business.view_customerorder', raise_exception=True)
def view_customerorder(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        orders = CustomerOrder.objects.all().order_by('-id')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            orders = CustomerOrder.objects.filter(store=store).order_by('-id')
        except UserStore.DoesNotExist:
            orders = CustomerOrder.objects.all().order_by('-id')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'orders':orders
    }
    return render(request, 'customerorder/view_customerorder.html', context)

@permission_required('business.add_customerorder', raise_exception=True)
def add_customerorder(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        stores = Store.objects.all().order_by('name')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            stores = Store.objects.filter(id=store.id).order_by('name')
        except UserStore.DoesNotExist:
            stores = Store.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'stores': stores,
    }
    if request.method == 'POST':
        product_name = request.POST['product']
        purchase_price = parse_decimal(request.POST['purchase_price'])
        transport_cost = parse_decimal(request.POST['transport_cost'])
        customs_duty = parse_decimal(request.POST['customs_duty'])
        selling_price = parse_decimal(request.POST['selling_price'])
        quantity = int(request.POST['quantity'])
        deposit_amount = parse_decimal(request.POST['deposit_amount'])
        ordered_at = request.POST['ordered_at']
        client_id = request.POST['client']
        store = request.POST['store']
        subcategory_id = request.POST['subcategory']
        category_id = request.POST['category']
        if CustomerOrder.objects.filter(ordered_at=ordered_at, product_name=product_name, client_id=client_id,store_id=store).exists():
            context['error_message'] = 'Cette commande existe déjà.'
            return render(request, 'customerorder/add_customerorder.html', context)
        
        profit_margin = selling_price - (customs_duty + transport_cost + purchase_price) 
        
        old_order = CustomerOrder.objects.create(
            ordered_at=ordered_at, 
            product_name=product_name, 
            client_id=client_id,
            selling_price=selling_price,
            quantity=quantity,
            deposit_amount=deposit_amount,
            created_by=current_user,
            store_id = store,
            purchase_price=purchase_price,
            transport_cost=transport_cost,
            customs_duty=customs_duty,
            subcategory_id=subcategory_id,
            category_id=category_id,
            profit_margin=profit_margin,
            is_completed = True if deposit_amount == (selling_price * quantity) else False
        )
        orders = CustomerOrder.objects.exclude(reference__isnull=True).exclude(reference__exact='').order_by('-id')
        last_order = orders.first()

        # Date actuelle à utiliser pour la référence
        now = old_order.ordered_at
        if isinstance(now, str):
            try:
                now = datetime.strptime(now, "%Y-%m-%d").date()
            except ValueError:
                return JsonResponse({'error': 'Format de date invalide. Utilisez YYYY-MM-DD.'}, status=400)
        year_suffix = now.strftime('%y')
        month = now.strftime('%m')

        # Initialisation du numéro
        new_number = 1

        if last_order:
            try:
                last_reference = last_order.reference  # Ex: "C-0012/05/25"
                parts = last_reference.split('/')
                if len(parts) == 3:
                    number_part = parts[0].replace('C-', '')  # "0012"
                    last_month = parts[1]
                    last_year = parts[2]

                    if last_month == month and last_year == year_suffix:
                        new_number = int(number_part) + 1
            except Exception as e:
                # En cas d'erreur, on garde new_number = 1
                pass

        # Générer et assigner la nouvelle référence
        reference = f'C-{new_number:04d}/{month}/{year_suffix}'
        old_order.reference = reference
        old_order.save()

        return redirect('view_customerorder')
    return render(request, 'customerorder/add_customerorder.html', context)

@permission_required('business.change_customerorder', raise_exception=True)
def change_customerorder(request,order_id):
    order = get_object_or_404(CustomerOrder, id=order_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        stores = Store.objects.all().order_by('name')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            stores = Store.objects.filter(id=store.id).order_by('name')
        except UserStore.DoesNotExist:
            stores = Store.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'order':order,
        'stores':stores
    }
    if request.method == 'POST':
        product_name = request.POST['product']
        purchase_price = parse_decimal(request.POST['purchase_price'])
        transport_cost = parse_decimal(request.POST['transport_cost'])
        customs_duty = parse_decimal(request.POST['customs_duty'])
        selling_price = parse_decimal(request.POST['selling_price'])
        quantity = int(request.POST['quantity'])
        deposit_amount = parse_decimal(request.POST['deposit_amount'])
        ordered_at = request.POST['ordered_at']
        client_id = request.POST['client']
        store_id = request.POST['store']
        subcategory_id = request.POST['subcategory']
        category_id = request.POST['category']
        if CustomerOrder.objects.filter(ordered_at=ordered_at, product_name=product_name, client_id=client_id,store_id=store_id).exclude(id=order_id).exists():
            context['error_message'] = 'Cette commande existe déjà.'
            return render(request, 'customerorder/change_customerorder.html', context)
        
        profit_margin = selling_price - (customs_duty + transport_cost + purchase_price) 
        order.ordered_at=ordered_at 
        order.product_name=product_name 
        order.client_id=client_id
        order.store_id=store_id
        order.selling_price=selling_price
        order.quantity=quantity
        order.deposit_amount=deposit_amount
        order.created_by=current_user
        order.purchase_price=purchase_price
        order.transport_cost=transport_cost
        order.customs_duty=customs_duty
        order.subcategory_id=subcategory_id
        order.category_id=category_id
        order.profit_margin=profit_margin
        is_completed = True if deposit_amount == (selling_price * quantity) else False
        order.is_completed=is_completed
        order.save()
        return redirect('view_customerorder')
    return render(request, 'customerorder/change_customerorder.html', context)

@permission_required('business.delete_customerorder', raise_exception=True)
def delete_customerorder(request,order_id):
    order = get_object_or_404(CustomerOrder, id=order_id)
    try:
        productreturn = ProductReturn.objects.get(id=order_id)
        productreturn.delete()
    except ProductReturn.DoesNotExist:
            pass
    order.delete()
    return redirect('view_customerorder')

@csrf_exempt
def getOrderProducts(request):
    try:
        data = []
        products = OrderProduct.objects.all().order_by('name').distinct()
        for product in products:
            data.append(
                {
                    'name' : product.name,
                }
            )
        return JsonResponse({'products' : data}, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def getOrderCategory(request):
    try:
        data = []
        categories = Category.objects.all().order_by("name").distinct()
        for categorie in categories:
            data.append(
                {
                    'id' : categorie.id,
                    'name' : categorie.name,
                }
            )
        return JsonResponse({'categories' : data}, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def getOrderSubCategory(request,category_id):
    try:
        data = []
        subcategories = SubCategory.objects.filter(category_id=category_id).order_by("name").distinct()
        for subcategory in subcategories:
            data.append(
                {
                    'id' : subcategory.id,
                    'name' : subcategory.name,
                }
            )
        return JsonResponse({'subcategories' : data}, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def addOrdercategory(request):
    if request.method == 'POST':
        data = json.loads(request.body)
        category_name = data.get("category_name")
        subcategories = data.get("subcategories", [])

        # Création de la catégorie
        category = Category.objects.create(name=category_name)

        # Création des sous-catégories
        for name in subcategories:
            SubCategory.objects.create(name=name, category=category)

        return JsonResponse({"success": True, "id": category.id})

    return JsonResponse({"success": False, "message": "Méthode non autorisée."}, status=405)

@csrf_exempt
def addOrderSubCategory(request):
    try:
        subcategory_name = request.GET.get('subcategory_name', '').strip().upper()
        category_id = request.GET.get('category_id', '')
        category = Category.objects.get(id=category_id)
        if category:
            subcategories = SubCategory.objects.filter(name=subcategory_name, category=category)
            if subcategories.exists():
                return JsonResponse({'success': False,'error': 'Cette sous-catégorie existe deja : '})
            subcategory = SubCategory.objects.create(name=subcategory_name, category=category)
            subcategory.save()
            return JsonResponse({'success': True,'subcategory_id' : subcategory.id}, safe=False)
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)
    
@csrf_exempt
def addOrderProduct(request):
    try:
        product_name = request.GET.get('product_name', '').strip().upper()
        products = OrderProduct.objects.filter(name=product_name)
        if products.exists():
            return JsonResponse({'success': False,'error': 'Cette produit existe deja : '})
        OrderProduct.objects.create(name=product_name)
        return JsonResponse({'success': True,'product_name' : product_name}, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def getOrderCients(request):
    try:
        data = []
        clients = Client.objects.all().order_by('first_name','last_name','phone').distinct()
        for client in clients:
            data.append(
                {
                    'id' : client.id,
                    'first_name' : client.first_name,
                    'last_name' : client.last_name,
                    'phone' : client.phone,
                }
            )
        return JsonResponse({'clients' : data}, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def addOrderClient(request):
    try:
        first_name = request.GET.get('first_name', '').strip()
        last_name = request.GET.get('last_name', '').strip()
        phone = request.GET.get('phone', '').strip()
        
        if not first_name or not last_name or not phone:
            return JsonResponse({'success': False, 'message': 'Veuillez remplir tous les champs requis.'})
        
        if Client.objects.filter(phone=phone).exists():
            return JsonResponse({'success': False, 'message': 'Un client avec ce numéro de téléphone existe déjà.'})
        
        if Client.objects.filter(first_name=first_name,last_name=last_name,phone=phone).exists():
            return JsonResponse({'success': False, 'message': 'Ce client existe déjà.'})
        
        client = Client.objects.create(
            first_name=first_name,
            last_name=last_name,
            phone=phone,
        )
        return JsonResponse({'success': True, 'message': 'Client ajouté avec succès!', 'client_id': client.id})
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

@csrf_exempt
def changeOrderClient(request):
    try:
        first_name = request.GET.get('first_name', '').strip()
        last_name = request.GET.get('last_name', '').strip()
        phone = request.GET.get('phone', '').strip()
        client_id = request.GET.get('client_id', '')
        
        if not first_name or not last_name or not phone:
            return JsonResponse({'success': False, 'message': 'Veuillez remplir tous les champs requis.'})
        
        if Client.objects.filter(phone=phone).exclude(id=client_id).exists():
            return JsonResponse({'success': False, 'message': 'Un client avec ce numéro de téléphone existe déjà.'})
        
        if Client.objects.filter(first_name=first_name,last_name=last_name,phone=phone).exclude(id=client_id).exists():
            return JsonResponse({'success': False, 'message': 'Ce client existe déjà.'})
        
        client = Client.objects.filter(id=client_id).first()
        
        client.first_name = first_name
        client.last_name = last_name
        client.phone = phone
        client.save()
        return JsonResponse({'success': True, 'message': 'Client modifier avec succès!', 'client_id': client.id})
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)
    
@csrf_exempt
def orderCompleted(request):
    try:
        order_id = request.GET.get('order_id')
        payment = parse_decimal(request.GET.get('payment'))
        order = CustomerOrder.objects.filter(id=order_id).first()
        order.deposit_amount = order.deposit_amount + payment
        order.is_completed = True
        order.save()
        return JsonResponse({'success': True,'payment' : payment}, safe=False)
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)
    
@permission_required('business.view_productreturn', raise_exception=True)
def view_productreturn(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        productreturns = ProductReturn.objects.all().order_by('-id')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            productreturns = ProductReturn.objects.filter(store=store).order_by('-id')
        except UserStore.DoesNotExist:
            productreturns = ProductReturn.objects.all().order_by('-id')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'productreturns':productreturns 
    }
    return render(request, 'productreturn/view_productreturn.html', context)

@permission_required('business.add_productreturn', raise_exception=True)
def add_productreturn(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        stores = Store.objects.all().order_by('name')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            stores = Store.objects.filter(id=store.id).order_by('name')
        except UserStore.DoesNotExist:
            stores = Store.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'stores':stores
    }
    if request.method == 'POST':
        returned_at = request.POST['returned_at']
        total_amount = parse_decimal(request.POST['total_amount'])
        reason = request.POST['reason']
        refund_amount = parse_decimal(request.POST['refund_amount'])
        return_type = request.POST['return_type']
        store_id = request.POST['store']
        ref = request.POST['reference']
        if ProductReturn.objects.filter(returned_at=returned_at, reference=ref,return_type=return_type,store_id=store_id).exists():
            context['error_message'] = 'Cette retour de commande ou vente existe déjà.'
            return render(request, 'productreturn/add_productreturn.html', context)
        
        old_productreturn = ProductReturn.objects.create(
            returned_at=returned_at, 
            total_amount=total_amount, 
            reason=reason,
            refund_amount=refund_amount,
            return_type=return_type,
            store_id = store_id,
            created_by=current_user
        )
        old_productreturn.save()
        productreturns = ProductReturn.objects.exclude(reference__isnull=True).exclude(reference__exact='').order_by('-id')
        last_productreturn = productreturns.first()

        # Date actuelle à utiliser pour la référence
        now = old_productreturn.returned_at
        if isinstance(now, str):
            try:
                now = datetime.strptime(now, "%Y-%m-%d").date()
            except ValueError:
                return JsonResponse({'error': 'Format de date invalide. Utilisez YYYY-MM-DD.'}, status=400)
            
        year_suffix = now.strftime('%y')
        month = now.strftime('%m')

        # Initialisation du numéro
        new_number = 1

        if last_productreturn:
            try:
                last_reference = last_productreturn.reference  # Ex: "R-0012/05/25"
                parts = last_reference.split('/')
                if len(parts) == 3:
                    number_part = parts[0].replace('R-', '')  # "0012"
                    last_month = parts[1]
                    last_year = parts[2]

                    if last_month == month and last_year == year_suffix:
                        new_number = int(number_part) + 1
            except Exception as e:
                # En cas d'erreur, on garde new_number = 1
                pass

        # Générer et assigner la nouvelle référence
        reference = f'R-{new_number:04d}/{month}/{year_suffix}'
        old_productreturn.reference = reference
        if return_type == "Commande":
            order = CustomerOrder.objects.filter(reference=ref).first()
            order.delete()
        else:
            sale = Sale.objects.filter(reference=ref).first()
            old_productreturn.sale = sale
            old_store = sale.store
            old_items = SaleItem.objects.filter(sale=sale)
            for item in old_items:
                old_storestock = StoreStock.objects.filter(store=old_store,product=item.product,id=item.storestock_id).first()
                old_storestock.stock_out = old_storestock.stock_out - item.quantity
                old_storestock.quantity = old_storestock.stock_in - old_storestock.stock_out
                old_storestock.save()
            sale.delete()
        old_productreturn.save()
        return redirect('view_productreturn')
    return render(request, 'productreturn/add_productreturn.html', context)

@permission_required('business.delete_productreturn', raise_exception=True)
def delete_productreturn(request,productreturn_id):
    productreturn = get_object_or_404(ProductReturn, id=productreturn_id)
    productreturn.delete()
    return redirect('view_productreturn')

@csrf_exempt
def getTotalAndRefundAmount(request):
    try:
        return_type = request.GET.get('return_type', '')
        reference = request.GET.get('reference', '')
        store_id = request.GET.get('store_id', '')
        if return_type == "Commande":
            ref = CustomerOrder.objects.filter(reference=reference,store_id=store_id).first()
            if ref:
                total_amount = ref.selling_price * ref.quantity
                deposit_amount = ref.deposit_amount
                if ref.is_completed:
                    if total_amount == deposit_amount:
                        refund_amount = total_amount
                else:
                    refund_amount = deposit_amount
        elif return_type == "Vente":
            ref = Sale.objects.filter(reference=reference,store_id=store_id).first()
            if ref:
                total_amount = ref.total
                refund_amount = ref.total
        return JsonResponse({'success': True,'total_amount' : total_amount,'refund_amount' : refund_amount}, safe=False)
    
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)
    
@permission_required('business.view_expense', raise_exception=True)
def view_expense(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        expenses = Expense.objects.all().order_by('-id')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            expenses = Expense.objects.filter(store=store).order_by('-id')
        except UserStore.DoesNotExist:
            expenses = Expense.objects.all().order_by('-id')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'expenses':expenses 
    }
    return render(request, 'expense/view_expense.html', context)

@permission_required('business.add_expense', raise_exception=True)
def add_expense(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        stores = Store.objects.all().order_by('name')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            stores = Store.objects.filter(id=store.id).order_by('name')
        except UserStore.DoesNotExist:
            stores = Store.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'stores':stores
    }
    if request.method == 'POST':
        store = request.POST['store']
        amount = parse_decimal(request.POST['amount'])
        expense_type = request.POST['expense_type']
        created_by = current_user
        date = request.POST['date']
        description = request.POST['description'].strip()
        if Expense.objects.filter(store_id=store, expense_type=expense_type,date=date).exists():
            context['error_message'] = 'Cette depense existe déjà.'
            return render(request, 'expense/add_expense.html', context)
        Expense.objects.create(
            store_id=store,
            amount=amount,
            description=description,
            created_by=created_by,
            date=date,
            expense_type=expense_type
        )
        return redirect('view_expense')
    return render(request, 'expense/add_expense.html', context)

@permission_required('business.change_expense', raise_exception=True)
def change_expense(request,expense_id):
    expense = get_object_or_404(Expense, id=expense_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    if current_user.is_superuser:
        stores = Store.objects.all().order_by('name')
    else:
        try:
            userstore = UserStore.objects.get(user=current_user)
            store = userstore.store
            stores = Store.objects.filter(id=store.id).order_by('name')
        except UserStore.DoesNotExist:
            stores = Store.objects.all().order_by('name')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'expense':expense,
        'stores':stores
    }
    if request.method == 'POST':
        store = request.POST['store']
        amount = parse_decimal(request.POST['amount'])
        expense_type = request.POST['expense_type']
        created_by = current_user
        date = request.POST['date']
        description = request.POST['description'].strip()
        if Expense.objects.filter(store_id=store, expense_type=expense_type,date=date).exclude(id=expense_id).exists():
            context['error_message'] = 'Cette depense existe déjà.'
            return render(request, 'expense/change_expense.html', context)
        expense.store_id=store
        expense.amount=amount
        expense.description=description
        expense.created_by=created_by
        expense.date=date
        expense.expense_type=expense_type
        expense.save()
        return redirect('view_expense')
    return render(request, 'expense/change_expense.html', context)

@permission_required('business.delete_expense', raise_exception=True)
def delete_expense(request,expense_id):
    expense = get_object_or_404(Expense, id=expense_id)
    expense.delete()
    return redirect('view_expense')

@csrf_exempt
def get_order_to_print(request,order_id):
    order = get_object_or_404(CustomerOrder, id=order_id)
    if not order:
        return JsonResponse({'error': 'Aucune commande client trouvée'}, status=404)
    total = order.selling_price * order.quantity
    remaining = total - order.deposit_amount
    data = {
        'client': {
            'first_name': order.client.first_name if order.client else '',
            'last_name': order.client.last_name if order.client else '',
            'phone': order.client.phone if order.client else '',
        },
        'store': {
            'name': order.store.name if order.store else '',
            'location': order.store.location if order.store else '',
            'phone': order.store.phone if order.store else '',
            'email': order.store.email if order.store else '',
        },
        'reference': order.reference,
        'ordered_at': order.ordered_at.strftime('%d/%m/%Y'),
        'product_name': order.product_name,
        'selling_price': order.selling_price,
        'quantity': order.quantity,
        'deposit_amount': order.deposit_amount,
        'is_completed': order.is_completed,
        'total': total,
        'remaining':remaining
    }
    return JsonResponse(data)
@login_required
def alertstock(request):
    today = date.today()
    products = Product.objects.all()

    for product in products:
        # ----- Entrepôt général -----
        global_stocks = GlobalStock.objects.filter(product=product)
        lignes_saines = [gs for gs in global_stocks if gs.quantity > gs.stock_alert]

        if global_stocks.exists() and not lignes_saines:
            total_quantity = sum(gs.quantity for gs in global_stocks)
            if not AlertStock.objects.filter(product=product, store__isnull=True, created_at=today).exists():
                AlertStock.objects.create(
                    product=product,
                    store=None,
                    message=f"Produit : {product.name} — Stock critique dans l'entrepôt général (total : {total_quantity} unités).",
                    reminder=True,
                    last_displayed=None
                )

        # ----- Par magasin -----
        store_stocks_all = StoreStock.objects.filter(product=product)
        stores = set(ss.store for ss in store_stocks_all)

        for store in stores:
            lignes_store = store_stocks_all.filter(store=store)
            lignes_saines = [ss for ss in lignes_store if ss.quantity > ss.stock_alert]

            if lignes_store.exists() and not lignes_saines:
                total_quantity = sum(ss.quantity for ss in lignes_store)
                if not AlertStock.objects.filter(product=product, store=store, created_at=today).exists():
                    AlertStock.objects.create(
                        product=product,
                        store=store,
                        message=f"Produit : {product.name} — Stock critique dans le magasin {store.name} (total : {total_quantity} unités).",
                        reminder=True,
                        last_displayed=None
                    )

@csrf_exempt
def view_alertstock(request):
    today = date.today()

    alerts = AlertStock.objects.filter(reminder=True).order_by('created_at')

    for alert in alerts:
        if alert.last_displayed is None:
            # Si today == created_at, afficher l'alerte
            if today == alert.created_at:
                alert.last_displayed = alert.created_at + timedelta(days=1)
                alert.save()
                return JsonResponse({
                    "success": True,
                    "id": alert.id,
                    "title": "Alerte de stock",
                    "message": alert.message
                })
        else:
            # Si today >= last_displayed, réafficher l'alerte
            if today >= alert.last_displayed:
                alert.last_displayed = today + timedelta(days=1)
                alert.save()
                return JsonResponse({
                    "success": True,
                    "id": alert.id,
                    "title": "Alerte de stock",
                    "message": alert.message
                })

    return JsonResponse({
        "success": False,
        "message": "Aucune alerte à afficher."
    })

@csrf_exempt
def dismiss_alertstock(request, alert_id):
    try:
        alert = AlertStock.objects.get(id=alert_id)
        alert.delete()
        return JsonResponse({"success": True})
    except AlertStock.DoesNotExist:
        return JsonResponse({"success": False, "message": "Alerte introuvable."})

def intcomma_float(value, decimal_places=2):
    try:
        value = float(value)
    except (TypeError, ValueError):
        return value
    formatted = f"{value:,.{decimal_places}f}"
    return formatted

def format_percentage(value):
    """
    Formate un pourcentage avec deux décimales, séparateur en point.
    Si la valeur est None, retourne "N/A"
    """
    if value is None:
        return "N/A"

    try:
        formatted = f"{value:.2f}".replace(",", ".")
        if value > 0:
            return f"+{formatted}%"
        elif value < 0:
            return f"-{formatted}%"
        else:
            return "0.00%"
    except (ValueError, TypeError):
        return "N/A"

@permission_required('business.view_dashboard', raise_exception=True)
def view_dashboard(request):
    selected_store = ""
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    stores = Store.objects.all().order_by('name')
    store_id = request.POST.get('store')

    today = now().date()
    first_day_current_month = today.replace(day=1)
    last_day_previous_month = first_day_current_month - timedelta(days=1)
    first_day_previous_month = last_day_previous_month.replace(day=1)

    if store_id:
        sales = Sale.objects.filter(store_id=store_id)
        sale_items = SaleItem.objects.filter(sale__store_id=store_id)
        orders = CustomerOrder.objects.filter(store_id=store_id, is_completed=True)
        selected_store = store_id
    else:
        sales = Sale.objects.all()
        sale_items = SaleItem.objects.all()
        orders = CustomerOrder.objects.filter(is_completed=True)

    current_month_sales = sales.filter(created_at__date__gte=first_day_current_month)
    previous_month_sales = sales.filter(
        created_at__date__gte=first_day_previous_month,
        created_at__date__lte=last_day_previous_month
    )

    current_month_sale_items = sale_items.filter(sale__created_at__date__gte=first_day_current_month)
    previous_month_sale_items = sale_items.filter(
        sale__created_at__date__gte=first_day_previous_month,
        sale__created_at__date__lte=last_day_previous_month
    )

    current_month_orders = orders.filter(ordered_at__gte=first_day_current_month)
    previous_month_orders = orders.filter(
        ordered_at__gte=first_day_previous_month,
        ordered_at__lte=last_day_previous_month
    )

    # Totaux ventes et commandes
    total_sale = sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    
    total_sale_profit = sale_items.aggregate(
        profit__sum = Sum(ExpressionWrapper(F('profit') * F('quantity'), output_field=DecimalField()))
    )['profit__sum'] or 0

    total_order_amount = orders.aggregate(
        total=Sum(ExpressionWrapper(F('selling_price') * F('quantity'), output_field=DecimalField()))
    )['total'] or 0

    total_order_profit = orders.aggregate(
        profit_margin__sum=Sum(ExpressionWrapper(F('profit_margin') * F('quantity'), output_field=DecimalField()))
    )['profit_margin__sum'] or 0

    total_revenue = total_sale + total_order_amount
    total_profit = total_sale_profit + total_order_profit

    # Par mois
    sale_current_month = current_month_sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    sale_previous_month = previous_month_sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0

    profit_current_month = current_month_sale_items.aggregate(Sum('profit'))['profit__sum'] or 0
    profit_previous_month = previous_month_sale_items.aggregate(Sum('profit'))['profit__sum'] or 0

    order_current_month = current_month_orders.aggregate(
        total=Sum(ExpressionWrapper(F('selling_price') * F('quantity'), output_field=DecimalField()))
    )['total'] or 0

    order_previous_month = previous_month_orders.aggregate(
        total=Sum(ExpressionWrapper(F('selling_price') * F('quantity'), output_field=DecimalField()))
    )['total'] or 0

    # Profit des commandes (mois)
    order_profit_current_month = current_month_orders.aggregate(Sum('profit_margin'))['profit_margin__sum'] or 0
    order_profit_previous_month = previous_month_orders.aggregate(Sum('profit_margin'))['profit_margin__sum'] or 0

    # Revenu
    revenue_current_month = sale_current_month + order_current_month
    revenue_previous_month = sale_previous_month + order_previous_month

    profit_total_current_month = profit_current_month + order_profit_current_month
    profit_total_previous_month = profit_previous_month + order_profit_previous_month

    # Pourcentages
    def percent_change(current, previous):
        if previous > 0:
            return round(((current - previous) / previous) * 100, 2)
        return None

    sale_change_percent = percent_change(sale_current_month, sale_previous_month)
    profit_change_percent = percent_change(profit_total_current_month, profit_total_previous_month)
    order_change_percent = percent_change(order_current_month, order_previous_month)
    revenue_change_percent = percent_change(revenue_current_month, revenue_previous_month)

    # Revenu par mois (graphique)
    monthly_sale = (
        sales.annotate(month=TruncMonth('created_at'))
        .values('month')
        .annotate(total_sale=Sum('total_amount'))
        .order_by('month')
    )

    formatted_monthly_sale = [
        {
            'month': DateFormat(entry['month']).format('M Y'),
            'total_sale': float(entry['total_sale']) if entry['total_sale'] else 0
        }
        for entry in monthly_sale
    ] if monthly_sale else []

    formatted_monthly_sale_json = mark_safe(json.dumps(formatted_monthly_sale))
    
    # Dictionnaire : {(store_name, category_name): {'revenue': ..., 'profit': ...}}
    store_category_data = defaultdict(lambda: {'revenue': Decimal('0.0'), 'profit': Decimal('0.0')})

    # --- Ventes ---
    for item in sale_items.select_related('product__category', 'sale__store'):
        store_name = item.sale.store.name
        category_name = item.product.category.name if item.product.category else "Inconnue"
        key = (store_name, category_name)

        quantity = Decimal(item.quantity or 0)
        revenue = Decimal(item.total_price or 0)
        profit = Decimal(item.profit or 0) * quantity

        store_category_data[key]['revenue'] += revenue
        store_category_data[key]['profit'] += profit

    # --- Commandes (CustomerOrder) ---
    for order in orders.select_related('store', 'category'):
        store_name = order.store.name if order.store else "Inconnu"
        category_name = order.category.name if order.category else "Inconnue"
        key = (store_name, category_name)

        quantity = Decimal(order.quantity or 0)
        selling_price = Decimal(order.selling_price or 0)
        revenue = selling_price * quantity
        profit = Decimal(order.profit_margin or 0) * quantity

        store_category_data[key]['revenue'] += revenue
        store_category_data[key]['profit'] += profit

    # Résultat final pour le template (formaté)
    storeprofits = [
        {
            'store': store,
            'category': category,
            'revenue': intcomma_float(values['revenue']),
            'profit': intcomma_float(values['profit']),
        }
        for (store, category), values in store_category_data.items()
    ]
    
    profitJson = {
        'total_sale':float(total_sale),
        'total_sale_profit':float(total_sale_profit),
        'total_order_profit':float(total_order_profit),
        'total_order':float(total_order_amount)
    }
    storeJson =[]
    for store in stores:
        storeJson.append(
            {
                'id' : store.id,
                'name' : store.name,
            }
        )
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'stores': stores,
        'selected_store': selected_store,
        # Revenu
        'total_revenue': intcomma_float(total_revenue),
        'revenue_change_percent': format_percentage(revenue_change_percent),
        'revenue_change_percent_raw': revenue_change_percent,
        # Ventes
        'total_sale': intcomma_float(total_sale),
        'sale_change_percent': format_percentage(sale_change_percent),
        'sale_change_percent_raw': sale_change_percent,
        # Bénéfices
        'total_profit': intcomma_float(total_profit),
        'profit_change_percent': format_percentage(profit_change_percent),
        'profit_change_percent_raw': profit_change_percent,
        # Commandes
        'total_order_amount': intcomma_float(total_order_amount),
        'order_change_percent': format_percentage(order_change_percent),
        'order_change_percent_raw': order_change_percent,
        # Revenu mensuel
        'formatted_monthly_sale_json': formatted_monthly_sale_json,
        'storeprofits':storeprofits,
        'profitJson': mark_safe(json.dumps(profitJson)),
        'storeJson': mark_safe(json.dumps(storeJson)),
    }

    return render(request, 'dashboard/view_dashboard.html', context)

@permission_required('business.view_dashboard', raise_exception=True)
def detail_dashboard(request, store, category):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    store_id = Store.objects.filter(name=store).first()
    sales = Sale.objects.filter(store_id=store_id)
    sale_items = SaleItem.objects.filter(sale__store_id=store_id)
    orders = CustomerOrder.objects.filter(store_id=store_id, is_completed=True)

    # Dictionnaire {(store, category, subcategory): {'revenue': ..., 'profit': ...}}
    store_category_subcategory_data = defaultdict(lambda: {'revenue': Decimal('0.0'), 'profit': Decimal('0.0')})

    # --- Récupérer tous les items et commandes correspondants au store et category ---
    # On suppose que sale_items et orders sont accessibles ici (adapter selon ton contexte)
    sale_items_filtered = sale_items.filter(
        sale__store__name=store,
        product__category__name=category
    ).select_related('product__subcategory', 'sale__store')

    orders_filtered = orders.filter(
        store__name=store,
        category__name=category
    ).select_related('subcategory')

    # Calcul pour les ventes
    for item in sale_items_filtered:
        subcategory_name = item.product.subcategory.name if item.product.subcategory else "Inconnue"
        key = (store, category, subcategory_name)
        quantity = Decimal(item.quantity or 0)
        revenue = Decimal(item.total_price or 0)
        profit = Decimal(item.profit or 0) * quantity

        store_category_subcategory_data[key]['revenue'] += revenue
        store_category_subcategory_data[key]['profit'] += profit

    # Calcul pour les commandes
    for order in orders_filtered:
        subcategory_name = order.subcategory.name if order.subcategory else "Inconnue"
        key = (store, category, subcategory_name)

        quantity = Decimal(order.quantity or 0)
        selling_price = Decimal(order.selling_price or 0)
        revenue = selling_price * quantity
        profit = Decimal(order.profit_margin or 0) * quantity

        store_category_subcategory_data[key]['revenue'] += revenue
        store_category_subcategory_data[key]['profit'] += profit

    # Préparer la liste pour le template (avec formatage)
    def intcomma_float(value, decimal_places=2):
        try:
            value = float(value)
        except (TypeError, ValueError):
            return value
        formatted = f"{value:,.{decimal_places}f}"
        return formatted

    storeprofits = [
        {
            'store': s,
            'category': c,
            'subcategory': sc,
            'revenue': intcomma_float(vals['revenue']),
            'profit': intcomma_float(vals['profit']),
        }
        for (s, c, sc), vals in store_category_subcategory_data.items()
    ]

    context = {
        'first_name': first_name,
        'last_name': last_name,
        'store': store,
        'category': category,
        'storeprofits': storeprofits,
    }
    return render(request, 'dashboard/detail_dashboard.html', context)

@csrf_exempt
def getProfitProducts(request,store,category,subcategory):
    try:
        store_id = Store.objects.filter(name=store).first()
        sales = Sale.objects.filter(store_id=store_id)
        sale_items = SaleItem.objects.filter(sale__store_id=store_id)
        orders = CustomerOrder.objects.filter(store_id=store_id, is_completed=True)
    
        # Dictionnaire {(store, category, subcategory,product): {'revenue': ..., 'profit': ...}}
        store_category_subcategory_product_data = defaultdict(lambda: {'revenue': Decimal('0.0'), 'profit': Decimal('0.0')})
        
        sale_items_filtered = sale_items.filter(
            sale__store__name=store,
            product__category__name=category,
            product__subcategory__name=subcategory
        ).select_related('product','product__category','product__subcategory', 'sale__store')

        orders_filtered = orders.filter(
            store__name=store,
            category__name=category,
            subcategory__name=subcategory
        ).select_related('subcategory','category','store')
        
        for item in sale_items_filtered:
            product_name = item.product.name if item.product else "Inconnue"
            key = (store, category, subcategory, product_name)

            quantity = Decimal(item.quantity or 0)
            revenue = Decimal(item.total_price or 0)
            profit = Decimal(item.profit or 0) * quantity
        
            store_category_subcategory_product_data[key]['revenue'] += revenue
            store_category_subcategory_product_data[key]['profit'] += profit
        for order in orders_filtered:
            product_name = order.product_name if order.product_name else "Inconnue"
            key = (store, category, subcategory, product_name)

            quantity = Decimal(order.quantity or 0)
            selling_price = Decimal(order.selling_price or 0)
            revenue = selling_price * quantity
            profit = Decimal(order.profit_margin or 0) * quantity

            store_category_subcategory_product_data[key]['revenue'] += revenue
            store_category_subcategory_product_data[key]['profit'] += profit
            
        # Préparer la liste pour le template (avec formatage)
        def intcomma_float(value, decimal_places=2):
            try:
                value = float(value)
            except (TypeError, ValueError):
                return value
            formatted = f"{value:,.{decimal_places}f}"
            return formatted

        storeprofits = [
            {
                'store': s,
                'category': c,
                'subcategory': sc,
                'product':pr,
                'revenue': intcomma_float(vals['revenue']),
                'profit': intcomma_float(vals['profit']),
            }
            for (s, c, sc, pr), vals in store_category_subcategory_product_data.items()
        ]
        return JsonResponse({'storeprofits' : storeprofits}, safe=False)
    except Exception as e:
        return JsonResponse({'error': 'Une erreur est survenue : ' + str(e)}, status=500)

def export_profit_excel(request, store_id):
    # 🔹 Récupérer les ventes et commandes terminées pour ce store
    start_date = request.GET.get('start_date')
    end_date = request.GET.get('end_date')

    sales = Sale.objects.filter(store_id=store_id)
    orders = CustomerOrder.objects.filter(store_id=store_id, is_completed=True)

    # 🔹 Filtrer selon les dates
    if start_date:
        start_date_obj = parse_date(start_date)
        if start_date_obj:
            sales = sales.filter(created_at__gte=datetime.combine(start_date_obj, datetime.min.time()))
            orders = orders.filter(ordered_at__gte=datetime.combine(start_date_obj, datetime.min.time()))

    if end_date:
        end_date_obj = parse_date(end_date)
        if end_date_obj:
            # Ajouter la fin de journée pour inclure toutes les commandes du dernier jour
            sales = sales.filter(created_at__lte=datetime.combine(end_date_obj, datetime.max.time()))
            orders = orders.filter(ordered_at__lte=datetime.combine(end_date_obj, datetime.max.time()))

    # 🔹 Récupérer les articles liés aux ventes filtrées
    sale_items = SaleItem.objects.filter(sale__in=sales)

    # 🔹 Calcul des revenues et bénéfices
    category_data = {}
    subcategory_data = {}
    product_data = {}

    # --- Ventes ---
    for item in sale_items:
        product = item.product
        revenue = item.total_price
        profit = item.profit * item.quantity

        # Catégorie
        cat = product.category.name if product.category else "Inconnue"
        category_data.setdefault(cat, {"revenue": Decimal(0), "profit": Decimal(0)})
        category_data[cat]["revenue"] += revenue
        category_data[cat]["profit"] += profit

        # Sous-catégorie
        subcat = product.subcategory.name if product.subcategory else "Inconnue"
        subcategory_data.setdefault(subcat, {"revenue": Decimal(0), "profit": Decimal(0)})
        subcategory_data[subcat]["revenue"] += revenue
        subcategory_data[subcat]["profit"] += profit

        # Produit
        prod = product.name
        product_data.setdefault(prod, {"revenue": Decimal(0), "profit": Decimal(0)})
        product_data[prod]["revenue"] += revenue
        product_data[prod]["profit"] += profit

    # --- Orders complétés ---
    for order in orders:
        revenue = order.selling_price * order.quantity
        profit = order.profit_margin * order.quantity  # ✅ correction ici

        # Catégorie
        cat = order.category.name if order.category else "Inconnue"
        category_data.setdefault(cat, {"revenue": Decimal(0), "profit": Decimal(0)})
        category_data[cat]["revenue"] += revenue
        category_data[cat]["profit"] += profit

        # Sous-catégorie
        subcat = order.subcategory.name if order.subcategory else "Inconnue"
        subcategory_data.setdefault(subcat, {"revenue": Decimal(0), "profit": Decimal(0)})
        subcategory_data[subcat]["revenue"] += revenue
        subcategory_data[subcat]["profit"] += profit

        # Produit
        prod = order.product_name
        product_data.setdefault(prod, {"revenue": Decimal(0), "profit": Decimal(0)})
        product_data[prod]["revenue"] += revenue
        product_data[prod]["profit"] += profit

    store = get_object_or_404(Store, id=store_id)
    # 🔹 Convertir les dates en objets datetime
    start_date_obj = datetime.strptime(start_date, "%Y-%m-%d")
    end_date_obj = datetime.strptime(end_date, "%Y-%m-%d")

    # 🔹 Formatage en jj/mm/aaaa
    start_date_str = start_date_obj.strftime("%d/%m/%Y")
    end_date_str = end_date_obj.strftime("%d/%m/%Y")

    # 🔹 Préparer le texte de la période
    if start_date_str == end_date_str:
        period_text = f"LE {start_date_str}"
    else:
        period_text = f"DU {start_date_str} AU {end_date_str}"

    # 🔹 Charger le modèle Excel
    template_path = os.path.join(settings.BASE_DIR, "static/template/profil.xlsx")
    wb = load_workbook(template_path)
    ws = wb.active

    currency_format = '#,##0" KMF"'
    bold_font = Font(bold=True)

    # 🔹 Préparer le message pour D2
    message = f"BÉNÉFICE RÉALISÉ PAR LE {store.name.upper()} {period_text}"
    ws["D2"] = message
    
    # --- Catégories : colonnes A–C à partir de ligne 7 ---
    row = 7
    total_revenue = Decimal(0)
    total_profit = Decimal(0)
    for cat, values in category_data.items():
        ws[f"A{row}"] = cat
        ws[f"B{row}"] = float(values["revenue"])
        ws[f"C{row}"] = float(values["profit"])
        
        ws[f"A{row}"].alignment = Alignment(horizontal='left', vertical='center')
        ws[f"B{row}"].alignment = Alignment(horizontal='right', vertical='center')
        ws[f"C{row}"].alignment = Alignment(horizontal='right', vertical='center')
        ws[f"B{row}"].number_format = currency_format
        ws[f"C{row}"].number_format = currency_format
        ws.row_dimensions[row].height = 44

        total_revenue += values["revenue"]
        total_profit += values["profit"]
        row += 1

    # 🔹 Total catégorie
    ws[f"A{row}"] = "TOTAL….................................."
    ws[f"B{row}"] = float(total_revenue)
    ws[f"C{row}"] = float(total_profit)
    ws[f"A{row}"].font = bold_font
    ws[f"B{row}"].font = bold_font
    ws[f"C{row}"].font = bold_font
    ws[f"A{row}"].alignment = Alignment(horizontal='left', vertical='center')
    ws[f"B{row}"].alignment = Alignment(horizontal='right', vertical='center')
    ws[f"C{row}"].alignment = Alignment(horizontal='right', vertical='center')
    ws[f"B{row}"].number_format = currency_format
    ws[f"C{row}"].number_format = currency_format
    ws.row_dimensions[row].height = 44

    # --- Sous-catégories : colonnes F–H ---
    row = 7
    total_revenue = Decimal(0)
    total_profit = Decimal(0)
    for subcat, values in subcategory_data.items():
        ws[f"F{row}"] = subcat
        ws[f"G{row}"] = float(values["revenue"])
        ws[f"H{row}"] = float(values["profit"])
        
        ws[f"F{row}"].alignment = Alignment(horizontal='left', vertical='center')
        ws[f"G{row}"].alignment = Alignment(horizontal='right', vertical='center')
        ws[f"H{row}"].alignment = Alignment(horizontal='right', vertical='center')
        ws[f"G{row}"].number_format = currency_format
        ws[f"H{row}"].number_format = currency_format
        ws.row_dimensions[row].height = 44

        total_revenue += values["revenue"]
        total_profit += values["profit"]
        row += 1

    # 🔹 Total sous-catégorie
    ws[f"F{row}"] = "TOTAL….................................."
    ws[f"G{row}"] = float(total_revenue)
    ws[f"H{row}"] = float(total_profit)
    ws[f"F{row}"].font = bold_font
    ws[f"G{row}"].font = bold_font
    ws[f"H{row}"].font = bold_font
    ws[f"F{row}"].alignment = Alignment(horizontal='left', vertical='center')
    ws[f"G{row}"].alignment = Alignment(horizontal='right', vertical='center')
    ws[f"H{row}"].alignment = Alignment(horizontal='right', vertical='center')
    ws[f"G{row}"].number_format = currency_format
    ws[f"H{row}"].number_format = currency_format
    ws.row_dimensions[row].height = 44

    # --- Produits : colonnes K–M ---
    row = 7
    total_revenue = Decimal(0)
    total_profit = Decimal(0)
    for prod, values in product_data.items():
        ws[f"K{row}"] = prod
        ws[f"L{row}"] = float(values["revenue"])
        ws[f"M{row}"] = float(values["profit"])
        
        ws[f"K{row}"].alignment = Alignment(horizontal='left', vertical='center')
        ws[f"L{row}"].alignment = Alignment(horizontal='right', vertical='center')
        ws[f"M{row}"].alignment = Alignment(horizontal='right', vertical='center')
        ws[f"L{row}"].number_format = currency_format
        ws[f"M{row}"].number_format = currency_format
        ws.row_dimensions[row].height = 44

        total_revenue += values["revenue"]
        total_profit += values["profit"]
        row += 1

    # 🔹 Total produits
    ws[f"K{row}"] = "TOTAL….................................."
    ws[f"L{row}"] = float(total_revenue)
    ws[f"M{row}"] = float(total_profit)
    ws[f"K{row}"].font = bold_font
    ws[f"L{row}"].font = bold_font
    ws[f"M{row}"].font = bold_font
    ws[f"K{row}"].alignment = Alignment(horizontal='left', vertical='center')
    ws[f"L{row}"].alignment = Alignment(horizontal='right', vertical='center')
    ws[f"M{row}"].alignment = Alignment(horizontal='right', vertical='center')
    ws[f"L{row}"].number_format = currency_format
    ws[f"M{row}"].number_format = currency_format
    ws.row_dimensions[row].height = 44
    # 🔹 Sauvegarde dans un buffer mémoire
    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    # 🔹 Préparer le nom du fichier Excel (en conservant le format jj-mm-aaaa)
    start_file_str = start_date_obj.strftime("%d-%m-%Y")
    end_file_str = end_date_obj.strftime("%d-%m-%Y")

    if start_file_str == end_file_str:
        filename = f"profit_{store.name.replace(' ','_')}_{start_file_str}.xlsx"
    else:
        filename = f"profit_{store.name.replace(' ','_')}_{start_file_str}_au_{end_file_str}.xlsx"
    # 🔹 Préparer la réponse HTTP
    response = HttpResponse(
        buffer,
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    response["Content-Disposition"] = f'attachment; filename="{filename}"'

    return response