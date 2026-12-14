from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken


def auth_response(user):
    refresh = RefreshToken.for_user(user)
    name = user.first_name or user.username.split('@')[0]
    return {
        'name': name,
        'email': user.email,
        'access': str(refresh.access_token),
        'refresh': str(refresh),
    }


@api_view(['POST'])
@permission_classes([AllowAny])
def signup(request):
    name = str(request.data.get('name', '')).strip()
    email = str(request.data.get('email', '')).strip().lower()
    password = str(request.data.get('password', ''))

    if not name or not email or not password:
        return Response({'detail': 'Name, email, and password are required.'}, status=400)
    if len(password) < 6:
        return Response({'detail': 'Password must be at least 6 characters.'}, status=400)
    if User.objects.filter(username=email).exists():
        return Response({'detail': 'An account with this email already exists.'}, status=400)

    user = User.objects.create_user(username=email, email=email, password=password, first_name=name)
    login(request, user)
    return Response(auth_response(user))


@api_view(['POST'])
@permission_classes([AllowAny])
def signin(request):
    email = str(request.data.get('email', '')).strip().lower()
    password = str(request.data.get('password', ''))
    user = authenticate(request, username=email, password=password)

    if user is None:
        return Response({'detail': 'Invalid email or password.'}, status=400)

    login(request, user)
    return Response(auth_response(user))


@api_view(['POST'])
def signout(request):
    logout(request)
    return Response({'detail': 'Signed out.'})
