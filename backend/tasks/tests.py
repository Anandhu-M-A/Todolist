from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Task


class TaskOwnershipTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='owner@example.com',
            email='owner@example.com',
            password='password123',
        )
        self.other_user = User.objects.create_user(
            username='other@example.com',
            email='other@example.com',
            password='password123',
        )
        self.task = Task.objects.create(
            title='Owned task',
            owner=self.user,
        )
        access = str(RefreshToken.for_user(self.user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

    def test_user_can_list_only_owned_tasks(self):
        Task.objects.create(title='Other task', owner=self.other_user)
        response = self.client.get('/api/tasks/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item['title'] for item in response.json()], ['Owned task'])

    def test_create_assigns_authenticated_owner(self):
        response = self.client.post('/api/tasks/', {
            'title': 'New task',
            'category': 'General',
            'priority': 'Medium',
            'time': '09:00',
        }, format='json')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Task.objects.get(title='New task').owner, self.user)

    def test_user_cannot_update_another_users_task(self):
        other_task = Task.objects.create(title='Private', owner=self.other_user)
        response = self.client.patch(
            f'/api/tasks/{other_task.id}/',
            {'completed': True},
            format='json',
        )

        self.assertEqual(response.status_code, 404)

    def test_focus_session_is_owned_and_task_must_belong_to_user(self):
        response = self.client.post('/api/focus-sessions/start/', {
            'task': self.task.id,
            'session_type': 'focus',
            'planned_duration_seconds': 1500,
        }, format='json')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['task'], self.task.id)

        private_task = Task.objects.create(title='Private', owner=self.other_user)
        denied = self.client.post('/api/focus-sessions/start/', {
            'task': private_task.id,
            'session_type': 'focus',
            'planned_duration_seconds': 1500,
        }, format='json')
        self.assertEqual(denied.status_code, 404)

    def test_pomodoro_preferences_can_be_updated(self):
        response = self.client.put('/api/pomodoro/preferences/', {
            'focus_minutes': 30,
            'short_break_minutes': 5,
            'automatic_breaks': True,
        }, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['focus_minutes'], 30)

    def test_notifications_are_private_and_read_actions_work(self):
        from .models import UserNotification

        owned = UserNotification.objects.create(
            user=self.user,
            task=self.task,
            title='Reminder',
            description='Task is due soon.',
            unique_key='owned:test',
        )
        UserNotification.objects.create(
            user=self.other_user,
            title='Private',
            description='Private notification.',
            unique_key='private:test',
        )

        response = self.client.get('/api/notifications/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item['id'] for item in response.json()], [owned.id])

        marked = self.client.post(f'/api/notifications/{owned.id}/mark_read/')
        self.assertEqual(marked.status_code, 200)
        owned.refresh_from_db()
        self.assertTrue(owned.is_read)
