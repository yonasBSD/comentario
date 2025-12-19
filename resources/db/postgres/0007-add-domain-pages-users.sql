------------------------------------------------------------------------------------------------------------------------
-- Domain pages to users (user's settings for a domain page)
------------------------------------------------------------------------------------------------------------------------

create table cm_domain_pages_users (
    page_id             uuid                                not null, -- Reference to the page
    user_id             uuid                                not null, -- Reference to the user
    notify_new_comments boolean   default false             not null, -- Whether the user is to be notified about new comments on the page
    ts_updated          timestamp default current_timestamp not null  -- When the record was last updated in the database
);

-- Constraints
alter table cm_domain_pages_users add primary key (page_id, user_id);
alter table cm_domain_pages_users add constraint fk_domain_pages_users_page_id foreign key (page_id) references cm_domain_pages(id) on delete cascade;
alter table cm_domain_pages_users add constraint fk_domain_pages_users_user_id foreign key (user_id) references cm_users(id)        on delete cascade;
