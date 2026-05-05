-- Store guest contact form data (name, email, phone) for requests created without login
ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS requester_name TEXT,
  ADD COLUMN IF NOT EXISTS requester_email TEXT,
  ADD COLUMN IF NOT EXISTS requester_phone TEXT;

COMMENT ON COLUMN public.maintenance_requests.requester_name IS 'Guest name from contact form (when requester_id is null)';
COMMENT ON COLUMN public.maintenance_requests.requester_email IS 'Guest email from contact form';
COMMENT ON COLUMN public.maintenance_requests.requester_phone IS 'Guest phone from contact form';

-- Allow unauthenticated/anon to submit contact form (requester_id = null)
CREATE POLICY "Allow guest contact form submissions" ON public.maintenance_requests
  FOR INSERT WITH CHECK (requester_id IS NULL);
