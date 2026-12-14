from django.conf import settings
from django.db import models
from django.utils import timezone


class Task(models.Model):
    PRIORITY_CHOICES = [
        ('High', 'High'),
        ('Medium', 'Medium'),
        ('Low', 'Low'),
    ]

    title = models.CharField(max_length=200)
    category = models.CharField(max_length=100, default='General')
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='Medium')
    time = models.CharField(max_length=20, default='Anytime')
    due_date = models.DateField(null=True, blank=True)
    completed_at = models.DateField(null=True, blank=True)
    completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='tasks',
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ['completed', '-created_at']

    def __str__(self):
        return self.title


class PomodoroPreference(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='pomodoro_preference',
    )
    focus_minutes = models.PositiveSmallIntegerField(default=25)
    short_break_minutes = models.PositiveSmallIntegerField(default=5)
    long_break_minutes = models.PositiveSmallIntegerField(default=15)
    sessions_before_long_break = models.PositiveSmallIntegerField(default=4)
    automatic_breaks = models.BooleanField(default=True)
    automatic_focus = models.BooleanField(default=False)
    sound_enabled = models.BooleanField(default=True)
    notifications_enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)


class FocusSession(models.Model):
    SESSION_TYPE_CHOICES = [
        ('focus', 'Focus'),
        ('short_break', 'Short break'),
        ('long_break', 'Long break'),
    ]
    STATUS_CHOICES = [
        ('running', 'Running'),
        ('paused', 'Paused'),
        ('completed', 'Completed'),
        ('interrupted', 'Interrupted'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='focus_sessions',
    )
    task = models.ForeignKey(
        Task,
        on_delete=models.SET_NULL,
        related_name='focus_sessions',
        null=True,
        blank=True,
    )
    session_type = models.CharField(max_length=20, choices=SESSION_TYPE_CHOICES, default='focus')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='running')
    planned_duration_seconds = models.PositiveIntegerField()
    elapsed_seconds = models.PositiveIntegerField(default=0)
    started_at = models.DateTimeField(auto_now_add=True)
    paused_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)


class NotificationPreference(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notification_preference',
    )
    notifications_enabled = models.BooleanField(default=True)
    browser_notifications_enabled = models.BooleanField(default=False)
    default_reminder_minutes = models.IntegerField(default=30)
    overdue_alerts_enabled = models.BooleanField(default=True)
    daily_summary_enabled = models.BooleanField(default=False)
    daily_summary_time = models.TimeField(default='09:00')
    updated_at = models.DateTimeField(auto_now=True)


class UserNotification(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='notifications',
        null=True,
        blank=True,
    )
    title = models.CharField(max_length=200)
    description = models.TextField()
    notification_type = models.CharField(max_length=30, default='reminder')
    is_read = models.BooleanField(default=False)
    unique_key = models.CharField(max_length=255, unique=True)
    scheduled_at = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class ReminderSchedule(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reminder_schedules',
    )
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='reminder_schedules',
    )
    remind_at = models.DateTimeField()
    offset_minutes = models.IntegerField()
    delivered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'task', 'remind_at'],
                name='unique_task_reminder_time',
            )
        ]
