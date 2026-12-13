from django.urls import path

from .views import signin, signout, signup

urlpatterns = [
    path('signup/', signup),
    path('signin/', signin),
    path('signout/', signout),
]
