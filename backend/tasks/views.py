from datetime import timedelta

from django.db.models import Sum
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    FocusSession,
    NotificationPreference,
    PomodoroPreference,
    Task,
    UserNotification,
)
from .serializers import (
    FocusSessionSerializer,
    NotificationPreferenceSerializer,
    PomodoroPreferenceSerializer,
    TaskSerializer,
    UserNotificationSerializer,
)


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Task.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class PomodoroPreferenceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        preference, _ = PomodoroPreference.objects.get_or_create(user=request.user)
        return Response(PomodoroPreferenceSerializer(preference).data)

    def put(self, request):
        preference, _ = PomodoroPreference.objects.get_or_create(user=request.user)
        serializer = PomodoroPreferenceSerializer(preference, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class FocusSessionViewSet(viewsets.ModelViewSet):
    serializer_class = FocusSessionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return FocusSession.objects.filter(user=self.request.user).select_related('task').order_by('-started_at')

    @action(detail=False, methods=['post'])
    def start(self, request):
        task = None
        task_id = request.data.get('task')
        if task_id:
            task = Task.objects.filter(id=task_id, owner=request.user).first()
            if task is None:
                return Response({'detail': 'Task not found.'}, status=status.HTTP_404_NOT_FOUND)

        session_type = request.data.get('session_type', 'focus')
        if session_type not in ('focus', 'short_break', 'long_break'):
            return Response({'detail': 'Invalid session type.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            planned_duration = int(request.data['planned_duration_seconds'])
        except (KeyError, TypeError, ValueError):
            return Response({'detail': 'planned_duration_seconds is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if planned_duration < 1:
            return Response({'detail': 'Duration must be positive.'}, status=status.HTTP_400_BAD_REQUEST)

        session = FocusSession.objects.create(
            user=request.user,
            task=task,
            session_type=session_type,
            status='running',
            planned_duration_seconds=planned_duration,
        )
        return Response(FocusSessionSerializer(session).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def pause(self, request, pk=None):
        session = self.get_object()
        elapsed = int(request.data.get('elapsed_seconds', session.elapsed_seconds))
        elapsed = max(0, min(elapsed, session.planned_duration_seconds))
        session.status = 'paused'
        session.elapsed_seconds = elapsed
        session.paused_at = timezone.now()
        session.save(update_fields=['status', 'elapsed_seconds', 'paused_at'])
        return Response(FocusSessionSerializer(session).data)

    @action(detail=True, methods=['post'])
    def resume(self, request, pk=None):
        session = self.get_object()
        session.status = 'running'
        session.paused_at = None
        session.save(update_fields=['status', 'paused_at'])
        return Response(FocusSessionSerializer(session).data)

    @action(detail=True, methods=['post'])
    def finish(self, request, pk=None):
        session = self.get_object()
        elapsed = int(request.data.get('elapsed_seconds', session.elapsed_seconds))
        elapsed = max(0, min(elapsed, session.planned_duration_seconds))
        outcome = request.data.get('outcome', 'completed')
        if outcome not in ('completed', 'interrupted'):
            return Response({'detail': 'Invalid outcome.'}, status=status.HTTP_400_BAD_REQUEST)
        session.status = outcome
        session.elapsed_seconds = elapsed
        session.finished_at = timezone.now()
        session.save(update_fields=['status', 'elapsed_seconds', 'finished_at'])
        return Response(FocusSessionSerializer(session).data)

    @action(detail=False, methods=['get'])
    def history(self, request):
        return Response(FocusSessionSerializer(self.get_queryset()[:100], many=True).data)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        sessions = self.get_queryset()
        focus_sessions = sessions.filter(session_type='focus')
        elapsed = focus_sessions.aggregate(total=Sum('elapsed_seconds'))['total'] or 0
        today = timezone.localdate()
        week_start = today - timedelta(days=today.weekday())
        month_start = today.replace(day=1)
        daily = focus_sessions.filter(started_at__date=today).aggregate(total=Sum('elapsed_seconds'))['total'] or 0
        weekly = focus_sessions.filter(started_at__date__gte=week_start).aggregate(total=Sum('elapsed_seconds'))['total'] or 0
        monthly = focus_sessions.filter(started_at__date__gte=month_start).aggregate(total=Sum('elapsed_seconds'))['total'] or 0

        productive = {}
        for session in focus_sessions.filter(started_at__isnull=False).only('started_at', 'elapsed_seconds'):
            day = timezone.localtime(session.started_at).date().isoformat()
            productive[day] = productive.get(day, 0) + session.elapsed_seconds
        most_productive_day = max(productive, key=productive.get) if productive else None

        per_task = {}
        for session in focus_sessions.filter(task__isnull=False).select_related('task'):
            key = session.task_id
            if key not in per_task:
                per_task[key] = {'task_id': key, 'task_title': session.task.title, 'focus_seconds': 0}
            per_task[key]['focus_seconds'] += session.elapsed_seconds

        return Response({
            'total_focus_sessions': focus_sessions.count(),
            'completed_sessions': focus_sessions.filter(status='completed').count(),
            'interrupted_sessions': focus_sessions.filter(status='interrupted').count(),
            'total_focus_seconds': elapsed,
            'daily_focus_seconds': daily,
            'weekly_focus_seconds': weekly,
            'monthly_focus_seconds': monthly,
            'most_productive_day': most_productive_day,
            'focus_time_per_task': list(per_task.values()),
        })


class NotificationPreferenceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        preference, _ = NotificationPreference.objects.get_or_create(user=request.user)
        return Response(NotificationPreferenceSerializer(preference).data)

    def put(self, request):
        preference, _ = NotificationPreference.objects.get_or_create(user=request.user)
        serializer = NotificationPreferenceSerializer(preference, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UserNotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return UserNotification.objects.filter(user=self.request.user).select_related('task')

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=['is_read'])
        return Response(UserNotificationSerializer(notification).data)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({'detail': 'Notifications marked as read.'})

    @action(detail=True, methods=['delete'])
    def delete_notification(self, request, pk=None):
        notification = self.get_object()
        notification.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['post'])
    def clear_all(self, request):
        deleted, _ = self.get_queryset().delete()
        return Response({'deleted': deleted})
