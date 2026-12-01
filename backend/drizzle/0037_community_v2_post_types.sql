-- Community V2 : nouveaux types de publication
ALTER TYPE post_type ADD VALUE IF NOT EXISTS 'discussion';
ALTER TYPE post_type ADD VALUE IF NOT EXISTS 'question';
ALTER TYPE post_type ADD VALUE IF NOT EXISTS 'story';
ALTER TYPE post_type ADD VALUE IF NOT EXISTS 'recommendation';
ALTER TYPE post_type ADD VALUE IF NOT EXISTS 'resource';
ALTER TYPE post_type ADD VALUE IF NOT EXISTS 'announcement';
ALTER TYPE post_type ADD VALUE IF NOT EXISTS 'poll';