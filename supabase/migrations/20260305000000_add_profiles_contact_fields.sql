-- Add contact fields to profiles for requester visibility (feedback)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT;

COMMENT ON COLUMN public.profiles.contact_email IS 'Email for feedback (visible to admin/technician on requests)';
COMMENT ON COLUMN public.profiles.contact_phone IS 'Phone for feedback (visible to admin/technician on requests)';

-- Technicians can view all profiles (to see requester contact for feedback)
CREATE POLICY "Technicians can view all profiles" ON public.profiles
  FOR SELECT USING (public.has_role(auth.uid(), 'technician'));
