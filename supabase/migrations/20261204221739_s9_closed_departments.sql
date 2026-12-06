-- S9 (#115, US-02): departments are a closed list. ADR 0013 amends ADR 0008:
-- create-on-use is now for COURSES only.
--
-- Before this, "Add a department" let any student invent a code (COMPSCI,
-- CSS), and it then showed up for everyone. Now:
--
--   1. Every department in the Vanderbilt catalogue is inserted here, so a
--      hosted project has the full list the moment this runs. (Migrations
--      are pushed by the deploy pipeline; the seed is not.) The list is
--      data/departments.json as scripts/import-catalogue.mjs wrote it on
--      2026-12-04. A later catalogue change needs a new migration.
--   2. No client can insert a department: the RLS policy and the grant go.
--   3. get_or_create_course() no longer creates a department. An unknown
--      code is refused with `unknown_department` (src/lib/errors.ts maps
--      it). A course missing from the catalogue -- special topics, graduate
--      sections -- is still created on use, under a real department and
--      without a title.
--
-- Departments students already invented are NOT deleted or changed: their
-- sessions keep their course, and the code still works for them. Whether
-- to map each one to a real code is a per-row decision; the query that
-- lists them is in the PR for #115 and in docs/adr/0013-closed-departments.md.
--
-- SEC-03's per-student insert limit (*_catalogue_insert_limit.sql) still
-- covers courses. Its departments trigger stays, but nothing reaches it now.
--
-- Never edit this file once it has merged. Add a new migration instead.


-- 1. The catalogue's departments. A row that already exists keeps its name;
--    only a missing one is filled in.
insert into public.departments (code, name) values
  ('AADS', 'African American Diaspora Studies'),
  ('AI', 'Artificial Intelligence'),
  ('ANTH', 'Anthropology'),
  ('ARA', 'Arabic'),
  ('ARAM', 'Aramaic and Syriac'),
  ('ARTS', 'Art Studio'),
  ('ASAM', 'Asian-American Studies'),
  ('ASIA', 'Asian Studies'),
  ('ASL', 'American Sign Language'),
  ('ASTR', 'Astronomy'),
  ('BASS', 'Performance Instruction: Bass'),
  ('BCB', 'Biochemistry & Chemical Biology'),
  ('BME', 'Biomedical Engineering'),
  ('BRQ', 'Baroque Performance'),
  ('BSCI', 'Biological Sciences'),
  ('BSSN', 'Performance Instruction: Bassoon'),
  ('BUS', 'Business'),
  ('BUSA', 'Business-Arts&Science'),
  ('CAL', 'Culture, Advocacy, & Leadership'),
  ('CALNYC', 'Culture,Advocacy,Leadership-NYC'),
  ('CCC', 'Connected Computing'),
  ('CE', 'Civil Engineering'),
  ('CES', 'Climate & Environmental Studies'),
  ('CHBE', 'Chemical and Biomolecular Engineering'),
  ('CHEB', 'Classical Hebrew'),
  ('CHEM', 'Chemistry'),
  ('CHIN', 'Chinese'),
  ('CHRK', 'Cherokee'),
  ('CLAR', 'Performance Instruction: Clarinet'),
  ('CLAS', 'Classics'),
  ('CLLO', 'Performance Instruction: Cello'),
  ('CMA', 'Cinema and Media Arts'),
  ('CMAT', 'Cinema, Media Arts, & Theatre'),
  ('CMST', 'Communication Studies'),
  ('COMP', 'Music Composition'),
  ('CORE', 'A&S College Core'),
  ('CREO', 'Haitian Creole Language'),
  ('CS', 'Computer Science'),
  ('CSET', 'Communication of Science and Technology'),
  ('CTLN', 'Catalan'),
  ('DF', 'Digital Fabrication'),
  ('DHUM', 'Digital Humanities'),
  ('DRUM', 'Performance Instruction: Drumset'),
  ('DS', 'Data Science'),
  ('ECE', 'Electrical & Computer Engineering'),
  ('ECON', 'Economics'),
  ('EDML', 'Multilingual Learner Education'),
  ('EDUC', 'Education'),
  ('EES', 'Earth and Environmental Sciences'),
  ('ENED', 'English Education'),
  ('ENGL', 'English'),
  ('ENGM', 'Engineering Management'),
  ('ENVE', 'Environmental Engineering'),
  ('ENVS', 'Environmental and Sustainability Studies'),
  ('ES', 'Engineering Science'),
  ('ESNYC', 'Engineering Science-NYC'),
  ('EUPH', 'Performance Instruction: Euphonium'),
  ('EUS', 'European Studies'),
  ('FDDL', 'Performance Instruction: Fiddle'),
  ('FLED', 'Foreign Language Education'),
  ('FLUT', 'Performance Instruction: Flute'),
  ('FREN', 'French'),
  ('GER', 'German'),
  ('GRK', 'Greek'),
  ('GSS', 'Gender and Sexuality Studies'),
  ('GTR', 'Performance Instruction: Guitar Classical'),
  ('HARP', 'Performance Instruction: Harp'),
  ('HART', 'History Of Art'),
  ('HARTNYC', 'History of Art - NYC'),
  ('HEBR', 'Hebrew'),
  ('HIST', 'History'),
  ('HISTNYC', 'History-NYC'),
  ('HMED', 'Humanities Education-PC'),
  ('HNUR', 'Hindi Urdu Language Instruction'),
  ('HOD', 'Human & Organizational Development'),
  ('HODC', 'H&OD: Community Leadership and Development'),
  ('HODE', 'H&OD: Education Policy'),
  ('HODH', 'H&OD: Health & Human Services'),
  ('HODI', 'H&OD: International Leadership and Policy'),
  ('HODL', 'H&OD: Leadership & Organizational Effectiveness'),
  ('HONS', 'Honors'),
  ('HORN', 'Performance Instruction: Horn'),
  ('HRPS', 'Performance Instruction: Harpsichord'),
  ('HUM', 'Humanities'),
  ('IDS', 'Innovation and Design Strategy'),
  ('IMM', 'Immersion Vanderbilt'),
  ('INDS', 'Interdisciplinary Studies'),
  ('INDSNYC', 'Interdisc Studies-NYC'),
  ('ITA', 'Italian'),
  ('JAPN', 'Japanese'),
  ('JAZZ', 'Performance Instruction: Jazz'),
  ('JS', 'Jewish Studies'),
  ('KICH', 'K''iche'' - Mayan Language'),
  ('KOR', 'Korean'),
  ('LACX', 'Latin Amer Caribbean Studies'),
  ('LAS', 'Latin American Studies'),
  ('LAT', 'Latin'),
  ('MALA', 'Malagasy'),
  ('MATH', 'Mathematics'),
  ('MCON', 'Conducting'),
  ('ME', 'Mechanical Engineering'),
  ('MENT', 'Music Business/Entrepreneurshp'),
  ('MHS', 'Medicine, Health, and Society'),
  ('MPED', 'Music Pedagogy'),
  ('MREP', 'Music Repertoire/Literature'),
  ('MS', 'Military Science'),
  ('MSE', 'Materials Science & Engineering'),
  ('MSPC', 'Military Science-PC'),
  ('MTEC', 'Music Technology'),
  ('MTED', 'Math Education'),
  ('MUED', 'Music Teacher Education'),
  ('MUKH', 'Keyboard Harmony'),
  ('MUSC', 'Musicianship'),
  ('MUSE', 'Ensembles'),
  ('MUSL', 'Musicology/Ethnomusicology'),
  ('MUSO', 'Other Music Courses'),
  ('MUTH', 'Music Theory'),
  ('MWEL', 'Musicians'' Wellness'),
  ('NANO', 'Nanoscience and Nanotechnology'),
  ('NEXT', 'Next Steps'),
  ('NS', 'Naval Science'),
  ('NSC', 'Neuroscience'),
  ('NSPC', 'Naval Science - Peabody'),
  ('OBOE', 'Performance Instruction: Oboe'),
  ('ORGN', 'Performance Instruction: Organ'),
  ('PBDY', 'Peabody College'),
  ('PERC', 'Performance Instruction: Percussion'),
  ('PERS', 'Persian'),
  ('PHIL', 'Philosophy'),
  ('PHYS', 'Physics'),
  ('PIAN', 'Performance Instruction: Piano'),
  ('PORT', 'Portuguese'),
  ('PPS', 'Public Policy Studies'),
  ('PSCH', 'Peabody Honors Scholars'),
  ('PSCI', 'Political Science'),
  ('PSY', 'Psychology (AS)'),
  ('PSYNYC', 'Psychology-NYC'),
  ('PSYPC', 'Psychology-PC'),
  ('QUEC', 'Quechua Language'),
  ('RLCD', 'Romance Languages, Cultures, and Diasporas'),
  ('RLST', 'Religious Studies'),
  ('RPW', 'Robert Penn Warren Center'),
  ('RUSS', 'Russian'),
  ('SAX', 'Performance Instruction: Saxophone'),
  ('SC', 'Scientific Computing'),
  ('SCED', 'Science Education'),
  ('SMED', 'Science Math Education'),
  ('SNSK', 'Sanskrit'),
  ('SOC', 'Sociology'),
  ('SPAN', 'Spanish'),
  ('SPED', 'Special Education'),
  ('SPEDH', 'Special Education: High Incidence'),
  ('SPEDS', 'Special Education: Severe'),
  ('SPEDV', 'Special Education: Vision'),
  ('SSED', 'Social Studies Education'),
  ('SWAH', 'Swahili'),
  ('TBTN', 'Tibetan Language'),
  ('THTR', 'Theatre'),
  ('TROM', 'Performance Instruction: Trombone'),
  ('TRPT', 'Performance Instruction: Trumpet'),
  ('TUBA', 'Performance Instruction: Tuba'),
  ('TURK', 'Turkish'),
  ('ULAW', 'Minor in Legal Studies'),
  ('VLA', 'Performance Instruction: Viola'),
  ('VLN', 'Performance Instruction: Violin'),
  ('VOIC', 'Performance Instruction: Voice')
on conflict (code) do update
  set name = coalesce(departments.name, excluded.name);


-- 2. Departments are read-only to every client.
drop policy if exists departments_insert on public.departments;
revoke insert on public.departments from authenticated;


-- 3. Course create-on-use, without department create-on-use. Same
--    signature, normalisation and race handling as s2_course_normalization.sql;
--    only the department insert is replaced by a refusal.
create or replace function public.get_or_create_course(
  p_department_code text,
  p_course_number text
)
returns uuid
language plpgsql
as $$
declare
  caller uuid := auth.uid();
  norm_dept text := public.normalize_department_code(p_department_code);
  norm_number text := public.normalize_course_number(p_course_number);
  found_course_id uuid;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  if norm_dept = '' then
    raise exception 'department_required' using errcode = 'P0001';
  end if;

  if norm_number !~ '^[0-9]{4}[A-Z]?$' then
    raise exception 'invalid_course_number' using errcode = 'P0001';
  end if;

  -- The closed list. Read through the caller's own SELECT policy
  -- (departments_select: every signed-in student), like everything else here.
  if not exists (select 1 from public.departments d where d.code = norm_dept) then
    raise exception 'unknown_department' using errcode = 'P0001';
  end if;

  insert into public.courses (department_code, number, created_by)
  values (norm_dept, norm_number, caller)
  on conflict (department_code, number) do nothing;

  select id into found_course_id
  from public.courses
  where department_code = norm_dept and number = norm_number;

  return found_course_id;
end;
$$;

-- create or replace keeps the existing grants (authenticated only; anon was
-- revoked in *_session_text_limits.sql). Restated so this file stands alone.
revoke all on function public.get_or_create_course(text, text) from public, anon;
grant execute on function public.get_or_create_course(text, text) to authenticated;
