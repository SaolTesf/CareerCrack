-- One account for each email address and each username, whatever the capital letters. It fails, and changes
-- nothing, if two accounts already differ only in capital letters.
CREATE UNIQUE INDEX users_email_lower_key ON careercrack.users (lower(email));
CREATE UNIQUE INDEX users_username_lower_key ON careercrack.users (lower(username));
