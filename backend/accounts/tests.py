from rest_framework.test import APITestCase


class AuthenticationTests(APITestCase):
    def test_signup_returns_jwt_tokens(self):
        response = self.client.post('/api/auth/signup/', {
            'name': 'Test User',
            'email': 'test@example.com',
            'password': 'password123',
        }, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.json())
        self.assertIn('refresh', response.json())

    def test_signin_requires_valid_credentials(self):
        signup = self.client.post('/api/auth/signup/', {
            'name': 'Test User',
            'email': 'test@example.com',
            'password': 'password123',
        }, format='json')
        self.assertEqual(signup.status_code, 200)

        response = self.client.post('/api/auth/signin/', {
            'email': 'test@example.com',
            'password': 'wrong-password',
        }, format='json')

        self.assertEqual(response.status_code, 400)
