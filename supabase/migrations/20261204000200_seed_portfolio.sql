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
          },
          {
            "id": "highlighted-projects",
            "type": "highlighted-projects",
            "content": "Highlighted Projects",
            "properties": {
              "projects": [
                { "id": "dagba", "technicalTitle": "Automated Plant Care", "name": "Dagba", "tags": ["Arduino", "C++", "HTML"], "overview": "An automated plant-care system designed to help new growers look after their plants. An Arduino microcontroller runs the sensing and control logic in C++, and an HTML interface displays information.", "whatIBuilt": "I built the sensing and control flow around an Arduino microcontroller, then connected it to an HTML interface that makes the plant data easier to understand.", "gallery": [] },
                { "id": "whistleblower", "technicalTitle": "GBV Support App", "name": "Whistleblower", "tags": ["Thunkable", "Block coding"], "overview": "An app designed to support women experiencing or at risk of gender-based violence. Built in Thunkable using block-based programming.", "whatIBuilt": "I designed the app flow and implemented the experience in Thunkable using block-based programming.", "gallery": [] },
                { "id": "bookmarks", "technicalTitle": "Online Bookshelf", "name": "BookMarks", "tags": ["Astro", "YAML", "Supabase", "AWS"], "overview": "An online bookshelf built with Astro and YAML configuration. It uses Supabase for authentication and data storage and is deployed on AWS.", "whatIBuilt": "I built the Astro site, structured its content with YAML, connected authentication and storage through Supabase, and deployed it to AWS.", "gallery": [] },
                { "id": "portfolio-cms", "technicalTitle": "Portfolio CMS", "name": "Personal Portfolio", "tags": ["React", "Supabase"], "overview": "A custom React CMS for my portfolio. Its private Dev Mode lets me edit and publish site content, with Supabase storing the portfolio data.", "whatIBuilt": "I built the React editing experience, the draft and publish workflow, and the Supabase-backed content and media storage.", "gallery": [] }
              ]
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
