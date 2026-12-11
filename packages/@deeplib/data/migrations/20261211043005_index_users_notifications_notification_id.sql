-- migrate:no-transaction
CREATE INDEX CONCURRENTLY IF NOT EXISTS users_notifications_notification_id_idx ON public.users_notifications (notification_id);
