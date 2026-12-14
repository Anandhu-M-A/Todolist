from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def assign_existing_tasks(apps, schema_editor):
    Task = apps.get_model('tasks', 'Task')
    User = apps.get_model(*settings.AUTH_USER_MODEL.split('.'))
    first_user = User.objects.order_by('id').first()

    if first_user is not None:
        Task.objects.filter(owner__isnull=True).update(owner=first_user)


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('tasks', '0003_task_completed_at'),
    ]

    operations = [
        migrations.AddField(
            model_name='task',
            name='owner',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='tasks',
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.RunPython(assign_existing_tasks, migrations.RunPython.noop),
    ]
