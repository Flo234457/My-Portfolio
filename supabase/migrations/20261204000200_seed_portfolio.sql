-- Initial snapshot from src/data/initialSite.json.
with seed(document) as (
    values ($portfolio${
  "schemaVersion": 1,
  "site": {
    "pages": [
      {
        "id": "home",
        "slug": "",
        "title": "Home",
        "description": "Flourish Olushola’s software engineering portfolio and projects.",
        "blocks": [
          {
            "id": "profile-role",
            "type": "paragraph",
            "content": "Software engineering student",
            "properties": {
              "profileStyle": "role"
            }
          },
          {
            "id": "profile-name",
            "type": "heading",
            "content": "Flourish Olushola",
            "properties": {
              "profileStyle": "name"
            }
          },
          {
            "id": "profile-portrait",
            "type": "image",
            "content": "Portrait of Flourish Olushola",
            "properties": {
              "src": "/flourish.png",
              "width": 193,
              "height": 210,
              "profileStyle": "portrait"
            }
          },
          {
            "id": "profile-bio",
            "type": "paragraph",
            "content": "I study Immersive Software Engineering at the University of Limerick. I’ve worked with Java and Python through coursework and personal projects, and I’m interested in using technology to drive social change.",
            "properties": {
              "profileStyle": "bio"
            }
          },
          {
            "id": "profile-projects",
            "type": "button",
            "content": "View projects",
            "properties": {
              "href": "/projects",
              "profileStyle": "primaryAction"
            }
          },
          {
            "id": "profile-github",
            "type": "button",
            "content": "GitHub",
            "properties": {
              "href": "https://github.com/Flo234457",
              "icon": "github",
              "profileStyle": "secondaryAction"
            }
          }
        ]
      },
      {
        "id": 1,
        "slug": "projects",
        "title": "My Projects",
        "description": "Explore the software engineering projects built by Flourish Olushola.",
        "blocks": [
          {
            "id": 101,
            "type": "heading",
            "content": "My Projects"
          },
          {
            "id": 102,
            "type": "paragraph",
            "content": "Explore the projects I've built."
          },
          {
            "id": 103,
            "type": "button",
            "content": "View GitHub",
            "properties": {
              "href": "https://github.com/Flo234457",
              "icon": "github"
            }
          }
        ]
      },
      {
        "id": 2,
        "slug": "experience",
        "title": "My Experience",
        "description": "Learn about Flourish Olushola’s software engineering journey.",
        "blocks": [
          {
            "id": 201,
            "type": "heading",
            "content": "My Experience"
          },
          {
            "id": 202,
            "type": "paragraph",
            "content": "My software engineering journey."
          }
        ]
      }
    ],
    "navigation": [
      {
        "id": "nav-home",
        "pageId": "home"
      },
      {
        "id": "nav-projects",
        "pageId": 1,
        "label": "Projects"
      },
      {
        "id": "nav-experience",
        "pageId": 2,
        "label": "Experience"
      }
    ]
  }
}$portfolio$::jsonb)
), draft as (
    insert into public.website_drafts (site_key, document)
    select 'portfolio', document from seed
    on conflict (site_key) do nothing
)
insert into public.website_versions (site_key, version, document)
select 'portfolio', 1, document from seed
on conflict (site_key, version) do nothing;
