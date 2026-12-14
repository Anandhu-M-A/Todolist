from rest_framework import serializers

from .models import (
    FocusSession,
    NotificationPreference,
    PomodoroPreference,
    ReminderSchedule,
    Task,
    UserNotification,
)


class TaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = ['id', 'title', 'category', 'priority', 'time', 'due_date', 'completed_at', 'completed', 'created_at', 'owner']
        read_only_fields = ['id', 'created_at', 'owner']


class PomodoroPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = PomodoroPreference
        fields = [
            'focus_minutes',
            'short_break_minutes',
            'long_break_minutes',
            'sessions_before_long_break',
            'automatic_breaks',
            'automatic_focus',
            'sound_enabled',
            'notifications_enabled',
            'updated_at',
        ]
        read_only_fields = ['updated_at']

    def validate(self, attrs):
        for field in ('focus_minutes', 'short_break_minutes', 'long_break_minutes'):
            if field in attrs and not 1 <= attrs[field] <= 180:
                raise serializers.ValidationError({field: 'Duration must be between 1 and 180 minutes.'})
        if 'sessions_before_long_break' in attrs and not 1 <= attrs['sessions_before_long_break'] <= 12:
            raise serializers.ValidationError({'sessions_before_long_break': 'Choose between 1 and 12 sessions.'})
        return attrs


class FocusSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = FocusSession
        fields = [
            'id',
            'task',
            'session_type',
            'status',
            'planned_duration_seconds',
            'elapsed_seconds',
            'started_at',
            'paused_at',
            'finished_at',
        ]
        read_only_fields = [
            'id',
            'status',
            'started_at',
            'paused_at',
            'finished_at',
            'elapsed_seconds',
        ]


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = [
            'notifications_enabled',
            'browser_notifications_enabled',
            'default_reminder_minutes',
            'overdue_alerts_enabled',
            'daily_summary_enabled',
            'daily_summary_time',
            'updated_at',
        ]
        read_only_fields = ['updated_at']

    def validate_default_reminder_minutes(self, value):
        if not -10080 <= value <= 10080:
            raise serializers.ValidationError('Reminder offset must be within seven days.')
        return value


class UserNotificationSerializer(serializers.ModelSerializer):
    task_title = serializers.CharField(source='task.title', read_only=True)

    class Meta:
        model = UserNotification
        fields = [
            'id',
            'task',
            'task_title',
            'title',
            'description',
            'notification_type',
            'is_read',
            'scheduled_at',
            'created_at',
        ]
        read_only_fields = ['id', 'unique_key', 'created_at', 'task_title']
