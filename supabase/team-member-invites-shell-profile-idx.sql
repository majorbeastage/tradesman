-- Speeds team_member_invites lookups by shell_profile_id (org roster / portal).
create index if not exists team_member_invites_shell_profile_idx
  on public.team_member_invites (shell_profile_id);
