from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import signin, signout, signup

urlpatterns = [
    path('signup/', signup),
    path('signin/', signin),
    path('signout/', signout),
    path('refresh/', TokenRefreshView.as_view()),
]
