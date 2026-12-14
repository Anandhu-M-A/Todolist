from datetime import datetime, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from tasks.models import (
    NotificationPreference,
    ReminderSchedule,
    Task,
    UserNotification,
)


class Command(BaseCommand):
    help = 'Creates and delivers due task reminders and daily summaries.'

    def handle(self, *args, **options):
        now = timezone.now()

        for preference in NotificationPreference.objects.select_related('user').filter(notifications_enabled=True):
            user = preference.user
            for task in Task.objects.filter(owner=user, completed=False, due_date__isnull=False):
                due_at = self.task_due_datetime(task)
                if due_at is None:
                    continue

                offsets = {preference.default_reminder_minutes, 0}
                for offset in offsets:
                    remind_at = due_at - timedelta(minutes=abs(offset))
                    ReminderSchedule.objects.get_or_create(
                        user=user,
                        task=task,
                        remind_at=remind_at,
                        defaults={'offset_minutes': offset},
                    )

                if preference.overdue_alerts_enabled and due_at < now:
                    UserNotification.objects.get_or_create(
                        user=user,
                        task=task,
                        unique_key=f'overdue:{task.id}:{due_at.isoformat()}',
                        defaults={
                            'title': 'Task overdue',
                            'description': f'{task.title} was due at {timezone.localtime(due_at).strftime("%b %d, %I:%M %p")}.',
                            'notification_type': 'overdue',
                            'scheduled_at': due_at,
                        },
                    )

            if preference.daily_summary_enabled:
                summary_at = timezone.make_aware(
                    datetime.combine(now.date(), preference.daily_summary_time),
                    timezone.get_current_timezone(),
                )
                if summary_at <= now:
                    today_tasks = Task.objects.filter(owner=user, due_date=now.date())
                    completed = today_tasks.filter(completed=True).count()
                    overdue = today_tasks.filter(completed=False).count()
                    unique_key = f'daily-summary:{user.id}:{now.date().isoformat()}'
                    UserNotification.objects.get_or_create(
                        user=user,
                        unique_key=unique_key,
                        defaults={
                            'title': 'Daily productivity summary',
                            'description': (
                                f'Today: {today_tasks.count()} scheduled, '
                                f'{completed} completed, {overdue} pending.'
                            ),
                            'notification_type': 'daily_summary',
                            'scheduled_at': summary_at,
                        },
                    )

        with transaction.atomic():
            due_schedules = list(
                ReminderSchedule.objects.select_for_update()
                .filter(delivered_at__isnull=True, remind_at__lte=now)
                .select_related('task', 'user')
            )
            for schedule in due_schedules:
                UserNotification.objects.get_or_create(
                    user=schedule.user,
                    task=schedule.task,
                    unique_key=f'reminder:{schedule.task.id}:{schedule.remind_at.isoformat()}',
                    defaults={
                        'title': 'Task reminder',
                        'description': f'{schedule.task.title} is due soon.',
                        'notification_type': 'reminder',
                        'scheduled_at': schedule.remind_at,
                    },
                )
                schedule.delivered_at = now
                schedule.save(update_fields=['delivered_at'])

        self.stdout.write(self.style.SUCCESS('Reminder processing complete.'))

    def task_due_datetime(self, task):
        if not task.due_date:
            return None
        value = (task.time or '').strip()
        parsed = None
        for fmt in ('%H:%M', '%I:%M %p', '%I:%M%p'):
            try:
                parsed = datetime.strptime(value, fmt).time()
                break
            except ValueError:
                continue
        if parsed is None:
            parsed = datetime.min.time()
        naive = datetime.combine(task.due_date, parsed)
        return timezone.make_aware(naive, timezone.get_current_timezone())
