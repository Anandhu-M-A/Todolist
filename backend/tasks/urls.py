from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    FocusSessionViewSet,
    NotificationPreferenceView,
    NotificationViewSet,
    PomodoroPreferenceView,
    TaskViewSet,
)

router = DefaultRouter()
router.register('tasks', TaskViewSet, basename='task')
router.register('focus-sessions', FocusSessionViewSet, basename='focus-session')
router.register('notifications', NotificationViewSet, basename='notification')

urlpatterns = [
    path('pomodoro/preferences/', PomodoroPreferenceView.as_view()),
    path('notifications/preferences/', NotificationPreferenceView.as_view()),
    path('', include(router.urls)),
]
