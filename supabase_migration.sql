-- ============================================================================
-- KWENTONG GABI SUPABASE MIGRATION & RLS POLICIES
-- ============================================================================

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT,
    avatar TEXT,
    credits INTEGER DEFAULT 0,
    earnings INTEGER DEFAULT 0,
    is_creator BOOLEAN DEFAULT FALSE,
    creator_status TEXT DEFAULT 'none',
    referral_code TEXT,
    referral_count INTEGER DEFAULT 0,
    unlocked_story_ids TEXT[] DEFAULT ARRAY['story_01']::TEXT[],
    is_admin BOOLEAN DEFAULT FALSE,
    password_hash TEXT,
    password_salt TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. STORIES & AUDIO STORIES TABLES
CREATE TABLE IF NOT EXISTS public.stories (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    author_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    creator_name TEXT NOT NULL,
    creator_avatar TEXT,
    category TEXT NOT NULL,
    is_mature BOOLEAN DEFAULT FALSE,
    credit_price INTEGER DEFAULT 0,
    duration TEXT DEFAULT '05:00',
    audio_url TEXT NOT NULL,
    cover_image_url TEXT,
    script TEXT,
    plays_count INTEGER DEFAULT 0,
    likes_count INTEGER DEFAULT 0,
    tips_total INTEGER DEFAULT 0,
    is_episode_one BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.audio_stories (
    LIKE public.stories INCLUDING ALL
);

-- 3. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audio_stories ENABLE ROW LEVEL SECURITY;

-- 4. RLS POLICIES FOR STORIES (Using auth.uid())
DROP POLICY IF EXISTS "Enable read access for all users" ON public.stories;
CREATE POLICY "Enable read access for all users" ON public.stories
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for authenticated creators" ON public.stories;
CREATE POLICY "Enable insert for authenticated creators" ON public.stories
    FOR INSERT WITH CHECK (
        auth.uid() IS NOT NULL AND (
            author_id = auth.uid() OR creator_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Enable update for owner or admin" ON public.stories;
CREATE POLICY "Enable update for owner or admin" ON public.stories
    FOR UPDATE USING (
        auth.uid() IS NOT NULL AND (
            author_id = auth.uid() OR creator_id = auth.uid()
        )
    );

-- Audio stories policies
DROP POLICY IF EXISTS "Enable read access for all users on audio_stories" ON public.audio_stories;
CREATE POLICY "Enable read access for all users on audio_stories" ON public.audio_stories
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for authenticated creators on audio_stories" ON public.audio_stories;
CREATE POLICY "Enable insert for authenticated creators on audio_stories" ON public.audio_stories
    FOR INSERT WITH CHECK (
        auth.uid() IS NOT NULL AND (
            author_id = auth.uid() OR creator_id = auth.uid()
        )
    );

-- 5. VERIFICATION QUERY
SELECT 
    table_name, 
    column_name, 
    data_type 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name IN ('profiles', 'stories', 'audio_stories')
  AND column_name IN ('id', 'user_id', 'creator_id', 'author_id');
