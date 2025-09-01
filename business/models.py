from datetime import date
from django.db import models
from django.contrib.auth.models import User

class SalesPos(models.Model):
    pass

class Dashboard(models.Model):
    pass

class Category(models.Model):
    name = models.CharField(max_length=255)

class SubCategory(models.Model):
    name = models.CharField(max_length=255)
    category = models.ForeignKey(Category, on_delete=models.CASCADE)

class Product(models.Model):
    name = models.CharField(max_length=255)
    barcode = models.CharField(max_length=100, unique=True)
    subcategory = models.ForeignKey(SubCategory, on_delete=models.CASCADE)
    image = models.CharField(max_length=255,default="")
    brand = models.CharField(max_length=100)
    category = models.ForeignKey(Category, on_delete=models.CASCADE)

class GlobalStock(models.Model):
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    stock_in = models.PositiveIntegerField()
    stock_out = models.PositiveIntegerField()
    stock_alert = models.PositiveIntegerField()
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2)
    transport_cost = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    customs_duty = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    date = models.DateField()

class Store(models.Model):
    name = models.CharField(max_length=100)
    location = models.CharField(max_length=255)
    phone = models.CharField(max_length=20,default='')
    email = models.EmailField(default='')
    registration_number = models.CharField(max_length=50,default='')
    
class UserStore(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    
class StoreStock(models.Model):
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    total_unit_cost = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    store = models.ForeignKey(Store, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    stock_in = models.PositiveIntegerField()
    stock_out = models.PositiveIntegerField()
    stock_alert = models.PositiveIntegerField()
    date = models.DateField()
    globalstock = models.ForeignKey(GlobalStock, null=True, blank=True, on_delete=models.SET_NULL)

class StockMovement(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    movement_type = models.CharField(max_length=100)
    store = models.ForeignKey(Store, on_delete=models.CASCADE, null=True, blank=True)
    stock_alert = models.PositiveIntegerField()
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2)
    transport_cost = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    customs_duty = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    profit_margin = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    date = models.DateField()
    globalstock = models.ForeignKey(GlobalStock, null=True, blank=True, on_delete=models.SET_NULL)
    storestock = models.ForeignKey(StoreStock, null=True, blank=True, on_delete=models.SET_NULL)

class Sale(models.Model):
    reference = models.CharField(max_length=100,default='')
    store = models.ForeignKey(Store, on_delete=models.CASCADE)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2)
    discount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    amount_paid = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    is_fully_paid = models.BooleanField(default=False)

class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    total_price = models.DecimalField(max_digits=14, decimal_places=2)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    profit = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    storestock = models.ForeignKey(StoreStock, null=True, blank=True, on_delete=models.SET_NULL)

class Cart(models.Model):
    reference = models.CharField(max_length=100,default='')
    store = models.ForeignKey(Store, on_delete=models.CASCADE)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    viewMode = models.CharField(max_length=10,default='Devis')
    
class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    total_price = models.DecimalField(max_digits=14, decimal_places=2)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    
class Client(models.Model):
    first_name = models.CharField(max_length=255)
    last_name = models.CharField(max_length=255)
    phone = models.CharField(max_length=20)

class CustomerOrder(models.Model):
    client = models.ForeignKey(Client, on_delete=models.CASCADE)
    product_name = models.CharField(max_length=255)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    quantity = models.PositiveIntegerField()
    deposit_amount = models.DecimalField(max_digits=14, decimal_places=2)
    is_completed = models.BooleanField(default=False)
    ordered_at = models.DateField()
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)
    reference = models.CharField(max_length=100,default='')
    store = models.ForeignKey(Store, null=True, blank=True, on_delete=models.SET_NULL)
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    transport_cost = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    customs_duty = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    subcategory = models.ForeignKey(SubCategory, null=True, blank=True, on_delete=models.SET_NULL)
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL)
    profit_margin = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)

class OrderProduct(models.Model):
    name = models.CharField(max_length=255)
    
class ProductReturn(models.Model):
    return_type = models.CharField(max_length=100)
    reference = models.CharField(max_length=100,default='')
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    refund_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    reason = models.TextField(blank=True)
    returned_at = models.DateField(default=date.today())
    store = models.ForeignKey(Store, null=True, blank=True, on_delete=models.SET_NULL)
    created_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)

class Expense(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE)
    expense_type = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    date = models.DateField()
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)

class AlertStock(models.Model):
    store = models.ForeignKey(Store, null=True, blank=True, on_delete=models.SET_NULL)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    created_at = models.DateField(auto_now_add=True)
    message = models.CharField(max_length=255)
    reminder = models.BooleanField(default=False)
    last_displayed = models.DateField(null=True, blank=True)
    