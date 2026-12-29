-- Sample rows for a new, empty local database. Start the application once first, so that the tables exist, then:
--
--   psql -d careercrack -f server/dev-data.sql
--
-- The problem categories and the standard tags are already there.

\set ON_ERROR_STOP on

BEGIN;

INSERT INTO careercrack.users(first_name, last_name, username, email, hashed_password)
VALUES ('John', 'Doe', 'JohnDoe', 'johndoe@email.com', 'someHashedPassword'),
       ('Jane', 'Smith', 'jsmith99', 'jane.smith@example.net', 'someHashedPassword');

INSERT INTO careercrack.problems (user_id, category_id, title, external_link, difficulty, status, description, solution)
VALUES (1, 1, 'Two Sum', 'https://leetcode.com/problems/two-sum/', 'easy', 'SOLVED',
        'Given an array of integers, return indices of the two numbers that add up to a target.',
        'Use hash map for O(n) solution'),
       (1, 1, 'Merge Two Sorted Lists', 'https://leetcode.com/problems/merge-two-sorted-lists/', 'easy', 'REVIEW',
        'Merge two sorted linked lists.', 'Use two pointers'),
       (1, 2, 'Tell me about yourself', NULL, 'medium', 'TODO', 'Common behavioral question', NULL),
       (1, 3, 'Design a URL Shortener', NULL, 'hard', 'ATTEMPTED', 'Design a scalable URL shortening service',
        'Use base62 encoding and distributed cache'),
       (1, 1, 'Valid Parentheses', 'https://leetcode.com/problems/valid-parentheses/', 'easy', 'MASTERED',
        'Check if parentheses are balanced', 'Use stack data structure');

-- Sample data for problem_resources
INSERT INTO careercrack.problem_resources (problem_id, resource_type, url, description)
VALUES ((SELECT MIN(id) FROM careercrack.problems), 'video', 'https://youtube.com/example1',
        'NeetCode solution explanation'),
       ((SELECT MIN(id) FROM careercrack.problems), 'article', 'https://medium.com/example1', 'Alternative approach'),
       ((SELECT MAX(id) FROM careercrack.problems), 'video', 'https://youtube.com/example2',
        'System design walkthrough'),
       ((SELECT MAX(id) FROM careercrack.problems), 'article', 'https://leetcode.com/discuss/example',
        'Official solution');

-- sample data for the first user (documents are left out: they need a real uploaded file)
INSERT INTO careercrack.companies (user_id, name, website, industry, location)
VALUES (1, 'Acme Corp', 'https://acme.example.com', 'Software', 'Austin, TX'),
       (1, 'Globex', 'https://globex.example.com', 'Fintech', 'Dallas, TX'),
       (1, 'Initech', 'https://initech.example.com', 'Enterprise software', 'Remote'),
       (1, 'Umbrella Labs', 'https://umbrella.example.com', 'Biotech', 'Houston, TX'),
       (1, 'Hooli', 'https://hooli.example.com', 'Consumer tech', 'Remote');

INSERT INTO careercrack.applications
(user_id, company_id, role_title, status, salary_min, salary_max, location, work_mode, job_url, posting_date,
 applied_date, source, sort_order)
VALUES (1, (SELECT id FROM careercrack.companies WHERE user_id = 1 AND name = 'Acme Corp'), 'Backend Engineer',
        'INTERVIEWING', 120000, 150000, 'Austin, TX', 'HYBRID', 'https://acme.example.com/careers/101', '2026-09-28',
        '2026-10-01', 'LinkedIn', 0),
       (1, (SELECT id FROM careercrack.companies WHERE user_id = 1 AND name = 'Globex'), 'Platform Engineer', 'APPLIED',
        130000, 160000, 'Dallas, TX', 'ONSITE', 'https://globex.example.com/jobs/platform', '2026-10-10', '2026-10-14',
        'Company site', 0),
       (1, (SELECT id FROM careercrack.companies WHERE user_id = 1 AND name = 'Initech'), 'Software Engineer II',
        'BOOKMARKED', NULL, NULL, 'Remote', 'REMOTE', 'https://initech.example.com/jobs/se2', '2026-10-20', NULL,
        'Referral', 0),
       (1, (SELECT id FROM careercrack.companies WHERE user_id = 1 AND name = 'Umbrella Labs'), 'Cloud Engineer',
        'REJECTED', 110000, 140000, 'Houston, TX', 'HYBRID', 'https://umbrella.example.com/careers/7', '2026-09-01',
        '2026-09-05', 'LinkedIn', 0),
       (1, (SELECT id FROM careercrack.companies WHERE user_id = 1 AND name = 'Hooli'), 'Site Reliability Engineer',
        'OFFER_RECEIVED', 145000, 175000, 'Remote', 'REMOTE', 'https://hooli.example.com/jobs/sre', '2026-08-25',
        '2026-08-28', 'Recruiter', 0);

-- history for the five applications above (ids 1 to 5 on a fresh database)
INSERT INTO careercrack.application_status_history (application_id, from_status, to_status, changed_at)
VALUES (1, NULL, 'BOOKMARKED', '2026-09-29 09:00'),
       (1, 'BOOKMARKED', 'APPLIED', '2026-10-01 10:00'),
       (1, 'APPLIED', 'INTERVIEWING', '2026-10-09 15:30'),
       (2, NULL, 'BOOKMARKED', '2026-10-12 08:00'),
       (2, 'BOOKMARKED', 'APPLIED', '2026-10-14 11:00'),
       (3, NULL, 'BOOKMARKED', '2026-10-20 19:00'),
       (4, NULL, 'BOOKMARKED', '2026-09-02 09:00'),
       (4, 'BOOKMARKED', 'APPLIED', '2026-09-05 09:30'),
       (4, 'APPLIED', 'INTERVIEWING', '2026-09-15 13:00'),
       (4, 'INTERVIEWING', 'REJECTED', '2026-09-30 16:45'),
       (5, NULL, 'BOOKMARKED', '2026-08-26 09:00'),
       (5, 'BOOKMARKED', 'APPLIED', '2026-08-28 12:00'),
       (5, 'APPLIED', 'INTERVIEWING', '2026-09-08 14:00'),
       (5, 'INTERVIEWING', 'OFFER_RECEIVED', '2026-10-15 17:00');

INSERT INTO careercrack.contacts (user_id, company_id, name, contact_role, email, phone, linkedin_url, notes)
VALUES (1, (SELECT id FROM careercrack.companies WHERE user_id = 1 AND name = 'Acme Corp'), 'Dana Lee', 'Recruiter',
        'dana.lee@acme.example.com', '555-0142', 'https://linkedin.com/in/dana-lee-example',
        'Prefers email. Replied within a day.'),
       (1, (SELECT id FROM careercrack.companies WHERE user_id = 1 AND name = 'Acme Corp'), 'Marcus Chen',
        'Hiring Manager', 'marcus.chen@acme.example.com', NULL, 'https://linkedin.com/in/marcus-chen-example',
        'Leads the platform team.');

INSERT INTO careercrack.application_contacts (application_id, contact_id)
VALUES (1, (SELECT id FROM careercrack.contacts WHERE email = 'dana.lee@acme.example.com')),
       (1, (SELECT id FROM careercrack.contacts WHERE email = 'marcus.chen@acme.example.com'));

INSERT INTO careercrack.application_events (application_id, event_type, title, event_at, location, remind_at)
VALUES (1, 'INTERVIEW', 'Technical interview with Marcus', '2026-11-03 19:00+00', 'https://meet.example.com/acme-tech',
        '2026-11-02 19:00+00'),
       (1, 'ASSESSMENT', 'Take-home exercise due', '2026-11-01 04:59+00', NULL, '2026-10-31 15:00+00'),
       (2, 'FOLLOW_UP', 'Email recruiter for an update', '2026-10-28 15:00+00', NULL, '2026-10-28 14:00+00'),
       (5, 'OFFER_DEADLINE', 'Respond to the offer', '2026-11-06 22:00+00', NULL, '2026-11-04 15:00+00');

INSERT INTO careercrack.application_activities (application_id, event_id, activity_type, title, occurred_at,
                                                questions_asked, notes, self_rating)
VALUES (1, NULL, 'INTERVIEW', 'Recruiter screen', '2026-10-09 15:30+00',
        'Why Acme? Walk me through your last project. Salary expectations?',
        'Friendly call. Next step is a technical round with the hiring manager. Ask about on-call.', 4);

COMMIT;
