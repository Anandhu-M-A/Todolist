# Deployment configuration

## Render backend

1. Create or select a PostgreSQL database.
2. Create a Render Blueprint using `render.yaml`, or add the web service manually.
3. Set `DATABASE_URL` to the PostgreSQL internal or external connection URL.
4. Set `SECRET_KEY` to a strong unique value.
5. Set `DEBUG=False`.
6. Use this build command:
   `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`
7. Use this start command:
   `gunicorn config.wsgi:application`
8. Add a Render Cron Job with schedule `*/5 * * * *` and command:
   `python manage.py process_reminders`
9. Give the cron job the same `DATABASE_URL` and `SECRET_KEY` values as the web service.

## Vercel frontend

1. Set the repository root directory to `frontend`.
2. Set the build command to `npm run build`.
3. Set the output directory to `dist`.
4. Set `VITE_API_BASE_URL` to the deployed Render backend origin, such as `https://your-service.onrender.com`.
5. Add the final Vercel origin to `CORS_ALLOWED_ORIGINS` in `backend/config/settings.py` if it differs from the existing origin.
