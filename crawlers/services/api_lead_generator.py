#!/usr/bin/env python3
"""
Lead Discovery Service v5.0
Multi-source lead discovery using real data sources only.
No synthetic/fake data generation - all results come from actual scraping.
"""

import os
import json
import time
import hashlib
import re
import uuid
from typing import Dict, List, Optional, Any, Set
from dataclasses import dataclass, asdict, field
from datetime import datetime, timedelta
from urllib.parse import quote, urlparse
import logging
import requests
from bs4 import BeautifulSoup
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_caching import Cache
from concurrent.futures import ThreadPoolExecutor, as_completed
import feedparser

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)
cache = Cache(app, config={'CACHE_TYPE': 'simple', 'CACHE_DEFAULT_TIMEOUT': 1800})

# ============= DATA CLASSES =============

@dataclass
class HiringPost:
    """Unified hiring post structure"""
    post_id: str
    platform: str
    post_url: str
    post_title: str
    post_content: str
    posted_date: str
    company_name: str
    company_domain: str = ""
    location: str = ""
    poster_info: Dict[str, Any] = field(default_factory=dict)
    contact_info: Dict[str, Any] = field(default_factory=dict)
    job_details: Dict[str, Any] = field(default_factory=dict)
    tech_stack: List[str] = field(default_factory=list)
    hiring_keywords: List[str] = field(default_factory=list)
    engagement_metrics: Dict[str, int] = field(default_factory=dict)
    verification_status: str = "verified"
    confidence_score: float = 0.0
    source_method: str = ""
    extracted_at: str = field(default_factory=lambda: datetime.now().isoformat())

@dataclass
class CompanyLead:
    """Complete company lead with all information"""
    lead_id: str
    company_name: str
    company_website: str
    company_domain: str
    industry: str
    location: str
    company_size: str
    description: str
    contacts: List[Dict]
    hiring_posts: List[Dict]
    tech_stack: List[str]
    hiring_signals: Dict
    social_profiles: Dict
    lead_score: float
    confidence_score: float
    data_sources: List[str]
    created_at: str
    # Additional fields used by discover_all_leads
    post_count: int = 0
    sources_found: List[str] = field(default_factory=list)
    locations: List[str] = field(default_factory=list)
    hiring_keywords: List[str] = field(default_factory=list)
    urgency_score: float = 0.0

# ============= DATABASE HELPER =============

def get_db_connection():
    """Get database connection using environment variables"""
    import psycopg2
    connection_string = os.getenv('DATABASE_URL')
    if not connection_string:
        raise ValueError("DATABASE_URL environment variable is required")
    return psycopg2.connect(connection_string)

# ============= LEAD CRAWLER =============

class LeadCrawler:
    """Lead discovery using real data sources only"""

    def __init__(self):
        self.session = requests.Session()
        self.user_agents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'
        ]
        self.hiring_keywords = [
            "we are hiring", "we're hiring", "now hiring", "hiring now",
            "join our team", "looking for", "seeking", "open position",
            "job opening", "career opportunity", "apply now", "urgent hiring"
        ]
        self.tech_keywords = [
            "python", "javascript", "react", "nodejs", "java", "aws",
            "docker", "kubernetes", "mongodb", "postgresql", "machine learning",
            "typescript", "golang", "rust", "ruby", "php", "angular", "vue"
        ]
        self.executor = ThreadPoolExecutor(max_workers=10)
        self._set_headers()

        # Database configuration
        self.connection_string = os.getenv('DATABASE_URL')
        self.tenant_id = os.getenv('TENANT_ID', '')

    def _set_headers(self):
        """Set random headers"""
        import random
        self.session.headers.update({
            'User-Agent': random.choice(self.user_agents),
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Connection': 'keep-alive'
        })

    # ========== DATABASE PERSISTENCE ==========

    def save_hiring_post(self, post_data: Dict) -> Optional[str]:
        """Save a hiring post to the database"""
        if not self.connection_string:
            logger.warning("DATABASE_URL not set, skipping DB save")
            return None
        try:
            import psycopg2
            with psycopg2.connect(self.connection_string) as conn:
                with conn.cursor() as cursor:
                    post_id = f"hiring_post_{uuid.uuid4().hex[:12]}"

                    hiring_keywords = post_data.get('hiring_keywords', [])
                    if isinstance(hiring_keywords, str):
                        hiring_keywords = [hiring_keywords]

                    tech_stack = post_data.get('tech_stack', [])
                    if isinstance(tech_stack, str):
                        tech_stack = [tech_stack]

                    cursor.execute("""
                        INSERT INTO hiring_posts (
                            id, tenant_id, platform, post_id, post_url, post_title,
                            post_content, posted_date, company_name, company_domain,
                            location, tech_stack, hiring_keywords, contact_info,
                            poster_info, job_details, engagement_metrics,
                            confidence_score, source_method, extracted_at
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        ON CONFLICT (id) DO UPDATE SET
                            post_content = EXCLUDED.post_content,
                            confidence_score = EXCLUDED.confidence_score,
                            updated_at = CURRENT_TIMESTAMP
                    """, (
                        post_id,
                        self.tenant_id,
                        post_data.get('platform', 'unknown'),
                        post_data.get('post_id', ''),
                        post_data.get('post_url', ''),
                        post_data.get('title', ''),
                        post_data.get('description', '')[:2000],
                        post_data.get('posted_time', datetime.now()),
                        post_data.get('company', 'Unknown Company'),
                        post_data.get('company_domain', ''),
                        post_data.get('location', ''),
                        json.dumps(tech_stack),
                        json.dumps(hiring_keywords),
                        json.dumps(post_data.get('contact_info', {})),
                        json.dumps(post_data.get('poster_info', {})),
                        json.dumps(post_data.get('job_details', {})),
                        json.dumps(post_data.get('engagement_metrics', {})),
                        post_data.get('confidence_score', 0.0),
                        post_data.get('source_method', 'web_scraping'),
                        datetime.now()
                    ))

                    logger.info(f"Saved hiring post {post_id} from {post_data.get('company', 'Unknown')}")
                    return post_id

        except Exception as e:
            logger.error(f"Error saving hiring post: {str(e)}")
            return None

    def save_lead_to_main_table(self, lead_data: Dict) -> Optional[str]:
        """Save lead to the main leads table"""
        if not self.connection_string:
            logger.warning("DATABASE_URL not set, skipping DB save")
            return None
        try:
            import psycopg2
            with psycopg2.connect(self.connection_string) as conn:
                with conn.cursor() as cursor:
                    lead_id = f"lead_{uuid.uuid4().hex[:12]}"

                    company_name = lead_data.get('company', 'Unknown Company')
                    description = lead_data.get('description', '')
                    location = lead_data.get('location', '')
                    platform = lead_data.get('platform', 'web_scraping')

                    lead_score = self._calculate_lead_score(lead_data)

                    cursor.execute("""
                        INSERT INTO leads (
                            id, tenant_id, company_name, website, description,
                            location, platform, post_count, hiring_urgency,
                            source_platforms, hiring_keywords, engagement_score,
                            lead_score, status, created_at
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """, (
                        lead_id,
                        self.tenant_id,
                        company_name,
                        lead_data.get('company_website', ''),
                        description[:500],
                        location,
                        platform,
                        1,
                        self._determine_urgency(lead_data),
                        json.dumps([platform]),
                        json.dumps(lead_data.get('hiring_keywords', [])),
                        lead_data.get('engagement_score', 0),
                        lead_score,
                        'active',
                        datetime.now()
                    ))

                    logger.info(f"Saved lead {lead_id} for {company_name}")
                    return lead_id

        except Exception as e:
            logger.error(f"Error saving lead to main table: {str(e)}")
            return None

    def _calculate_lead_score(self, lead_data: Dict) -> float:
        """Calculate lead score based on available data"""
        score = 0.0
        if lead_data.get('company'):
            score += 0.3
        keywords = lead_data.get('hiring_keywords', [])
        if keywords:
            score += min(len(keywords) * 0.1, 0.3)
        engagement = lead_data.get('engagement_metrics', {})
        if engagement:
            score += 0.2
        confidence = lead_data.get('confidence_score', 0.0)
        score += confidence * 0.2
        return min(score, 1.0)

    def _determine_urgency(self, lead_data: Dict) -> str:
        """Determine hiring urgency based on keywords and content"""
        content = (lead_data.get('description', '') + ' ' +
                  ' '.join(lead_data.get('hiring_keywords', []))).lower()
        urgent_keywords = ['urgent', 'asap', 'immediate', 'quickly', 'fast', 'now hiring']
        high_keywords = ['looking for', 'seeking', 'hiring', 'join our team']
        if any(keyword in content for keyword in urgent_keywords):
            return 'urgent'
        elif any(keyword in content for keyword in high_keywords):
            return 'high'
        else:
            return 'medium'

    # ========== REAL DATA SOURCE: RSS FEEDS ==========

    def search_rss_job_feeds(self, criteria: Dict) -> List[HiringPost]:
        """Search RSS feeds from job boards"""
        posts = []

        rss_feeds = [
            "https://remoteok.io/remote-jobs.rss",
            "https://weworkremotely.com/remote-jobs.rss",
        ]

        keywords = criteria.get('keywords', [])

        for feed_url in rss_feeds:
            try:
                feed = feedparser.parse(feed_url)

                for entry in feed.entries[:15]:
                    content = f"{entry.get('title', '')} {entry.get('summary', '')}".lower()

                    if any(kw.lower() in content for kw in keywords + self.hiring_keywords):
                        post = HiringPost(
                            post_id=hashlib.md5(entry.get('link', '').encode()).hexdigest()[:12],
                            platform="RSS Feed",
                            post_url=entry.get('link', ''),
                            post_title=entry.get('title', ''),
                            post_content=entry.get('summary', '')[:1000],
                            posted_date=entry.get('published', datetime.now().isoformat()),
                            company_name=self._extract_company_from_text(entry.get('title', '')),
                            location=self._extract_location_from_text(content),
                            contact_info=self._extract_contacts_from_text(content),
                            job_details={'description': entry.get('summary', '')},
                            tech_stack=self._extract_tech_from_text(content),
                            hiring_keywords=self._find_keywords_in_text(content),
                            confidence_score=0.8,
                            source_method="rss_feed",
                        )
                        posts.append(post)

            except Exception as e:
                logger.debug(f"RSS feed error for {feed_url}: {str(e)}")
                continue

        logger.info(f"Found {len(posts)} posts from RSS feeds")
        return posts

    # ========== REAL DATA SOURCE: GITHUB ISSUES ==========

    def search_github_jobs(self, criteria: Dict) -> List[HiringPost]:
        """Search GitHub Issues tagged with hiring labels"""
        posts = []

        try:
            params = {
                'q': f"is:issue is:open label:hiring {' '.join(criteria.get('keywords', ['developer'])[:2])}",
                'sort': 'created',
                'per_page': 20
            }

            response = self.session.get(
                "https://api.github.com/search/issues",
                params=params,
                timeout=10
            )

            if response.status_code == 200:
                data = response.json()

                for item in data.get('items', [])[:15]:
                    body = item.get('body', '') or ''
                    post = HiringPost(
                        post_id=str(item.get('id')),
                        platform="GitHub",
                        post_url=item.get('html_url', ''),
                        post_title=item.get('title', ''),
                        post_content=body[:1000],
                        posted_date=item.get('created_at', ''),
                        company_name=item.get('user', {}).get('login', ''),
                        location="Remote",
                        poster_info={'username': item.get('user', {}).get('login', '')},
                        tech_stack=self._extract_tech_from_text(body),
                        hiring_keywords=self._find_keywords_in_text(body),
                        engagement_metrics={'comments': item.get('comments', 0)},
                        confidence_score=0.85,
                        source_method="github_api",
                    )
                    posts.append(post)

        except Exception as e:
            logger.debug(f"GitHub API error: {str(e)}")

        logger.info(f"Found {len(posts)} posts from GitHub")
        return posts

    # ========== REAL DATA SOURCE: REDDIT ==========

    def search_reddit_jobs(self, criteria: Dict) -> List[HiringPost]:
        """Search Reddit job subreddits using public JSON API"""
        posts = []

        subreddits = ['forhire', 'remotejobs', 'jobbit', 'hiring']

        for subreddit in subreddits:
            try:
                url = f"https://www.reddit.com/r/{subreddit}/new.json"
                headers = {'User-Agent': 'Lead Discovery Bot 1.0'}

                response = requests.get(url, headers=headers, timeout=10)

                if response.status_code == 200:
                    data = response.json()

                    for post_data in data['data']['children'][:10]:
                        post_info = post_data['data']

                        if '[hiring]' in post_info.get('title', '').lower():
                            selftext = post_info.get('selftext', '')
                            post = HiringPost(
                                post_id=post_info.get('id', ''),
                                platform="Reddit",
                                post_url=f"https://reddit.com{post_info.get('permalink', '')}",
                                post_title=post_info.get('title', ''),
                                post_content=selftext[:1000],
                                posted_date=datetime.fromtimestamp(post_info.get('created_utc', 0)).isoformat(),
                                company_name=self._extract_company_from_text(post_info.get('title', '')),
                                location=self._extract_location_from_text(selftext),
                                poster_info={'username': post_info.get('author', '')},
                                contact_info=self._extract_contacts_from_text(selftext),
                                tech_stack=self._extract_tech_from_text(selftext),
                                hiring_keywords=self._find_keywords_in_text(selftext),
                                engagement_metrics={
                                    'upvotes': post_info.get('ups', 0),
                                    'comments': post_info.get('num_comments', 0)
                                },
                                confidence_score=0.75,
                                source_method="reddit_api",
                            )
                            posts.append(post)

                time.sleep(1)

            except Exception as e:
                logger.debug(f"Reddit error for r/{subreddit}: {str(e)}")
                continue

        logger.info(f"Found {len(posts)} posts from Reddit")
        return posts

    # ========== REAL DATA SOURCE: HACKER NEWS ==========

    def search_hackernews_hiring(self, criteria: Dict) -> List[HiringPost]:
        """Search Hacker News Who's Hiring threads"""
        posts = []

        try:
            response = requests.get("https://hacker-news.firebaseio.com/v0/topstories.json", timeout=10)

            if response.status_code == 200:
                story_ids = response.json()[:50]

                for story_id in story_ids:
                    story_response = requests.get(
                        f"https://hacker-news.firebaseio.com/v0/item/{story_id}.json",
                        timeout=10
                    )

                    if story_response.status_code == 200:
                        story = story_response.json()

                        if story and "who is hiring" in story.get('title', '').lower():
                            for comment_id in story.get('kids', [])[:20]:
                                comment_response = requests.get(
                                    f"https://hacker-news.firebaseio.com/v0/item/{comment_id}.json",
                                    timeout=10
                                )

                                if comment_response.status_code == 200:
                                    comment = comment_response.json()

                                    if comment and comment.get('text'):
                                        text = comment.get('text', '')

                                        post = HiringPost(
                                            post_id=str(comment_id),
                                            platform="HackerNews",
                                            post_url=f"https://news.ycombinator.com/item?id={comment_id}",
                                            post_title="HN Who's Hiring Post",
                                            post_content=text[:1000],
                                            posted_date=datetime.fromtimestamp(comment.get('time', 0)).isoformat(),
                                            company_name=self._extract_company_from_text(text),
                                            location=self._extract_location_from_text(text),
                                            poster_info={'username': comment.get('by', '')},
                                            contact_info=self._extract_contacts_from_text(text),
                                            tech_stack=self._extract_tech_from_text(text),
                                            hiring_keywords=self._find_keywords_in_text(text),
                                            confidence_score=0.9,
                                            source_method="hackernews_api",
                                        )
                                        posts.append(post)

                            break  # Found the hiring thread

        except Exception as e:
            logger.debug(f"HackerNews error: {str(e)}")

        logger.info(f"Found {len(posts)} posts from HackerNews")
        return posts

    # ========== REAL DATA SOURCE: INDEED PUBLIC ==========

    def search_indeed_public(self, criteria: Dict) -> List[HiringPost]:
        """Scrape Indeed public search pages for real job listings"""
        posts = []

        try:
            keywords = ' '.join(criteria.get('keywords', ['developer'])[:2])
            location = criteria.get('locations', ['United States'])[0]

            url = f"https://www.indeed.com/jobs?q={quote(keywords)}&l={quote(location)}"

            response = self.session.get(url, timeout=10)

            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')

                job_cards = soup.find_all('div', class_=re.compile('jobsearch-SerpJobCard|job_seen_beacon'))[:15]

                for card in job_cards:
                    try:
                        title = card.find('h2', class_='jobTitle') or card.find('a', {'data-testid': 'job-title'})
                        company = card.find('span', class_='companyName') or card.find('div', class_='companyName')
                        location_elem = card.find('div', class_='companyLocation') or card.find('span', class_='locationsContainer')

                        if title and company:
                            title_text = title.get_text(strip=True)
                            company_text = company.get_text(strip=True)
                            job_url = ""
                            link = title.find('a')
                            if link and link.get('href'):
                                job_url = "https://indeed.com" + link['href']

                            post = HiringPost(
                                post_id=hashlib.md5(f"{title_text}{company_text}".encode()).hexdigest()[:12],
                                platform="Indeed",
                                post_url=job_url,
                                post_title=title_text,
                                post_content=f"Job at {company_text}",
                                posted_date=datetime.now().isoformat(),
                                company_name=company_text,
                                location=location_elem.get_text(strip=True) if location_elem else location,
                                job_details={'source': 'indeed'},
                                tech_stack=self._extract_tech_from_text(title_text),
                                hiring_keywords=['hiring', 'open position'],
                                confidence_score=0.85,
                                source_method="indeed_public",
                            )
                            posts.append(post)

                    except Exception:
                        continue

        except Exception as e:
            logger.debug(f"Indeed search error: {str(e)}")

        logger.info(f"Found {len(posts)} posts from Indeed")
        return posts

    # ========== REAL DATA SOURCE: REMOTE OK API ==========

    def search_remoteok_jobs(self, criteria: Dict) -> List[HiringPost]:
        """Search Remote OK job board using their public API"""
        posts = []

        try:
            response = requests.get("https://remoteok.io/api", timeout=15)
            if response.status_code == 200:
                jobs = response.json()[1:]  # Skip metadata

                keywords = [k.lower() for k in criteria.get('keywords', []) + criteria.get('technologies', [])]

                for job in jobs[:20]:
                    description = job.get('description', '').lower()
                    position = job.get('position', '').lower()

                    if not keywords or any(kw in description or kw in position for kw in keywords):
                        company = job.get('company', '')
                        if not company or company.lower() in ('unknown', ''):
                            continue

                        post = HiringPost(
                            post_id=str(job.get('id', f"remote_{company}")),
                            platform="Remote OK",
                            post_url=job.get('url', 'https://remoteok.io'),
                            post_title=job.get('position', 'Remote Position'),
                            post_content=job.get('description', '')[:500],
                            posted_date=job.get('date', datetime.now().isoformat()),
                            company_name=company,
                            location="Remote",
                            contact_info={'apply_url': job.get('apply_url', '')},
                            tech_stack=job.get('tags', [])[:5],
                            hiring_keywords=['remote', 'hiring'],
                            confidence_score=0.9,
                            source_method="remoteok_api",
                        )
                        posts.append(post)

                        if len(posts) >= 10:
                            break

        except Exception as e:
            logger.debug(f"Remote OK error: {str(e)}")

        logger.info(f"Found {len(posts)} posts from Remote OK")
        return posts

    # ========== HELPER METHODS ==========

    def _extract_company_from_text(self, text: str) -> str:
        """Extract company name from text"""
        patterns = [
            r'(?:at|@)\s+([A-Z][A-Za-z0-9\s&]+)(?:\s|,|\.)',
            r'([A-Z][A-Za-z0-9\s&]+)\s+is\s+(?:hiring|looking)',
            r'(?:Join|join)\s+([A-Z][A-Za-z0-9\s&]+)'
        ]

        for pattern in patterns:
            match = re.search(pattern, text)
            if match:
                return match.group(1).strip()

        return "Unknown Company"

    def _extract_location_from_text(self, text: str) -> str:
        """Extract location from text"""
        common_locations = [
            "San Francisco", "New York", "Los Angeles", "Chicago", "Boston",
            "Seattle", "Austin", "Denver", "Remote", "USA", "UK", "Europe",
            "Asia", "India", "Canada", "Australia", "Mumbai", "Bangalore",
            "Delhi", "Hyderabad", "Pune", "Chennai"
        ]

        text_lower = text.lower()
        for location in common_locations:
            if location.lower() in text_lower:
                return location

        return ""

    def _extract_contacts_from_text(self, text: str) -> Dict:
        """Extract contact information from text"""
        contacts = {'emails': [], 'urls': []}

        email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
        emails = re.findall(email_pattern, text)
        contacts['emails'] = list(set(emails))[:3]

        url_pattern = r'https?://(?:www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b'
        urls = re.findall(url_pattern, text)
        contacts['urls'] = list(set(urls))[:3]

        return contacts

    def _extract_tech_from_text(self, text: str) -> List[str]:
        """Extract technology keywords from text"""
        found_tech = []
        text_lower = text.lower()

        for tech in self.tech_keywords:
            if tech.lower() in text_lower:
                found_tech.append(tech)

        return list(set(found_tech))[:10]

    def _find_keywords_in_text(self, text: str) -> List[str]:
        """Find hiring keywords in text"""
        found_keywords = []
        text_lower = text.lower()

        for keyword in self.hiring_keywords:
            if keyword.lower() in text_lower:
                found_keywords.append(keyword)

        return list(set(found_keywords))[:5]

    # ========== MAIN DISCOVERY ==========

    def discover_all_leads(self, criteria: Dict) -> Dict:
        """Discover leads from all real data sources"""
        logger.info("Starting lead discovery from real sources")

        all_posts = []
        sources_used = []
        errors = []

        time_filter = criteria.get('time_filter', 'week')

        # All real data sources
        methods = [
            ('Reddit Jobs', self.search_reddit_jobs),
            ('GitHub Jobs', self.search_github_jobs),
            ('RSS Feeds', self.search_rss_job_feeds),
            ('HackerNews', self.search_hackernews_hiring),
            ('Indeed', self.search_indeed_public),
            ('Remote OK', self.search_remoteok_jobs),
        ]

        for method_name, method_func in methods:
            try:
                logger.info(f"Searching {method_name}...")
                posts = method_func(criteria)

                if posts and time_filter != 'all':
                    posts = self._filter_posts_by_time(posts, time_filter)

                if posts:
                    all_posts.extend(posts)
                    sources_used.append(method_name)
                    logger.info(f"{method_name}: Found {len(posts)} posts")
                else:
                    logger.info(f"{method_name}: No posts found")

            except Exception as e:
                error_msg = f"{method_name}: {str(e)}"
                logger.error(f"Error: {error_msg}")
                errors.append(error_msg)
                continue

        if not all_posts:
            logger.warning("No posts found from any source")

        # Group posts by company
        companies = self._group_posts_by_company(all_posts)

        # Create leads
        leads = []
        for company_name, company_posts in companies.items():
            if company_name.lower() in ('unknown company', 'unknown', 'tech company', ''):
                continue
            lead = self._create_company_lead(company_name, company_posts, criteria)
            leads.append(lead)

        # Sort by score
        leads.sort(key=lambda x: x.lead_score, reverse=True)

        # Save to database if configured
        saved_posts = 0
        saved_leads = 0

        if self.connection_string:
            try:
                for post in all_posts:
                    post_data = {
                        'platform': post.platform,
                        'post_id': post.post_id,
                        'post_url': post.post_url,
                        'title': post.post_title,
                        'description': post.post_content,
                        'posted_time': post.posted_date,
                        'company': post.company_name,
                        'company_domain': post.company_domain,
                        'location': post.location,
                        'tech_stack': post.tech_stack,
                        'hiring_keywords': post.hiring_keywords,
                        'contact_info': post.contact_info,
                        'poster_info': post.poster_info,
                        'job_details': post.job_details,
                        'engagement_metrics': post.engagement_metrics,
                        'confidence_score': post.confidence_score,
                        'source_method': post.source_method
                    }
                    if self.save_hiring_post(post_data):
                        saved_posts += 1

                for lead in leads:
                    lead_data = {
                        'company': lead.company_name,
                        'description': f"Found {lead.post_count} hiring posts from {', '.join(lead.sources_found)}",
                        'location': ', '.join(lead.locations) if lead.locations else '',
                        'platform': ', '.join(lead.sources_found) if lead.sources_found else 'multiple',
                        'hiring_keywords': lead.hiring_keywords,
                        'tech_stack': lead.tech_stack,
                        'engagement_score': int(lead.urgency_score * 100),
                        'confidence_score': lead.confidence_score,
                        'lead_score': lead.lead_score,
                        'company_website': lead.company_website,
                        'engagement_metrics': {}
                    }
                    if self.save_lead_to_main_table(lead_data):
                        saved_leads += 1

                logger.info(f"Database saved: {saved_posts} posts, {saved_leads} leads")

            except Exception as e:
                logger.error(f"Database save error: {str(e)}")

        return {
            'success': len(leads) > 0,
            'leads': [asdict(lead) for lead in leads[:50]],
            'total_posts_found': len(all_posts),
            'total_companies': len(leads),
            'saved_posts': saved_posts,
            'saved_leads': saved_leads,
            'sources_used': sources_used,
            'errors': errors,
            'message': f'Found {len(leads)} companies from {len(sources_used)} sources.' if leads else f'No companies found from {len(methods)} sources.'
        }

    def _filter_posts_by_time(self, posts: List[HiringPost], time_filter: str) -> List[HiringPost]:
        """Filter posts by time frame"""
        if time_filter == 'all':
            return posts

        now = datetime.now()
        if time_filter == 'today':
            cutoff = now - timedelta(days=1)
        elif time_filter == 'week':
            cutoff = now - timedelta(days=7)
        elif time_filter == 'month':
            cutoff = now - timedelta(days=30)
        else:
            return posts

        filtered_posts = []
        for post in posts:
            try:
                if post.posted_date:
                    post_date = datetime.fromisoformat(post.posted_date.replace('Z', '+00:00'))
                    if post_date.replace(tzinfo=None) >= cutoff:
                        filtered_posts.append(post)
                else:
                    filtered_posts.append(post)
            except Exception:
                filtered_posts.append(post)

        return filtered_posts

    def _group_posts_by_company(self, posts: List[HiringPost]) -> Dict:
        """Group posts by company"""
        companies = {}

        for post in posts:
            company_name = post.company_name or "Unknown Company"
            if company_name not in companies:
                companies[company_name] = []
            companies[company_name].append(post)

        return companies

    def _create_company_lead(self, company_name: str, posts: List[HiringPost], criteria: Dict) -> CompanyLead:
        """Create company lead from posts"""
        all_contacts = []
        all_tech = set()
        all_locations = set()
        all_sources = set()

        for post in posts:
            if post.contact_info.get('emails'):
                for email in post.contact_info['emails']:
                    all_contacts.append({'type': 'email', 'value': email})
            all_tech.update(post.tech_stack)
            if post.location:
                all_locations.add(post.location)
            all_sources.add(post.platform)

        lead_score = min(len(posts) * 0.2 + len(all_contacts) * 0.1 + 0.5, 1.0)
        confidence_score = sum(p.confidence_score for p in posts) / len(posts)

        return CompanyLead(
            lead_id=hashlib.md5(company_name.encode()).hexdigest()[:12],
            company_name=company_name,
            company_website="",
            company_domain="",
            industry="Technology",
            location=list(all_locations)[0] if all_locations else "",
            company_size="",
            description=f"Currently hiring for {len(posts)} position(s)",
            contacts=all_contacts[:10],
            hiring_posts=[asdict(p) for p in posts[:5]],
            tech_stack=list(all_tech)[:15],
            hiring_signals={
                'total_posts': len(posts),
                'platforms': list(all_sources),
                'urgency': 'high' if len(posts) > 3 else 'medium'
            },
            social_profiles={},
            lead_score=lead_score,
            confidence_score=confidence_score,
            data_sources=list(all_sources),
            created_at=datetime.now().isoformat(),
            post_count=len(posts),
            sources_found=list(all_sources),
            locations=list(all_locations),
            hiring_keywords=list(set(kw for p in posts for kw in p.hiring_keywords))[:10],
            urgency_score=0.8 if len(posts) > 3 else 0.5,
        )


# ============= FLASK API =============

crawler = LeadCrawler()

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'service': 'lead_discovery',
        'status': 'healthy',
        'version': '5.0',
        'real_sources': [
            'RSS Feeds', 'GitHub Issues', 'Reddit Jobs',
            'HackerNews', 'Indeed', 'Remote OK'
        ],
        'database_configured': bool(os.getenv('DATABASE_URL'))
    })

@app.route('/scrape-companies', methods=['POST'])
def scrape_companies():
    """Lead discovery endpoint"""
    try:
        data = request.get_json() or {}
        result = crawler.discover_all_leads(data.get('searchCriteria', {}))
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/discover-companies', methods=['POST'])
def discover_companies():
    """Lead discovery endpoint (alias)"""
    try:
        data = request.get_json() or {}
        result = crawler.discover_all_leads(data.get('searchCriteria', {}))
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/discover-hiring-posts', methods=['POST'])
def discover_hiring_posts():
    """Lead discovery endpoint (alias)"""
    try:
        data = request.get_json() or {}
        result = crawler.discover_all_leads(data.get('searchCriteria', {}))
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/crawl-hiring-posts', methods=['POST'])
def crawl_hiring_posts():
    """Lead discovery endpoint (alias)"""
    try:
        data = request.get_json() or {}
        result = crawler.discover_all_leads(data)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/search-all-sources', methods=['POST'])
def search_all_sources():
    """Search all available real sources"""
    try:
        data = request.get_json() or {}
        criteria = data.get('criteria', {})

        if not criteria.get('keywords'):
            criteria['keywords'] = ['hiring', 'developer', 'engineer']
        if not criteria.get('locations'):
            criteria['locations'] = ['Remote', 'United States']

        result = crawler.discover_all_leads(criteria)
        return jsonify(result)

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/search-by-platform', methods=['POST'])
def search_by_platform():
    """Search a specific platform"""
    try:
        data = request.get_json() or {}
        platform = data.get('platform', 'reddit')
        criteria = data.get('criteria', {})

        platform_methods = {
            'reddit': crawler.search_reddit_jobs,
            'github': crawler.search_github_jobs,
            'hackernews': crawler.search_hackernews_hiring,
            'indeed': crawler.search_indeed_public,
            'rss': crawler.search_rss_job_feeds,
            'remoteok': crawler.search_remoteok_jobs,
        }

        method = platform_methods.get(platform.lower())
        if method:
            posts = method(criteria)
            return jsonify({
                'success': True,
                'platform': platform,
                'posts': [asdict(p) for p in posts],
                'count': len(posts)
            })
        else:
            return jsonify({'error': f'Platform {platform} not supported. Available: {list(platform_methods.keys())}'}), 400

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/quick-search', methods=['GET'])
def quick_search():
    """Quick search with minimal parameters"""
    try:
        keyword = request.args.get('q', 'developer')
        location = request.args.get('location', 'remote')

        criteria = {
            'keywords': [keyword],
            'locations': [location]
        }

        # Quick search using fastest methods only
        posts = []
        posts.extend(crawler.search_reddit_jobs(criteria))
        posts.extend(crawler.search_github_jobs(criteria))

        companies = crawler._group_posts_by_company(posts)

        return jsonify({
            'success': True,
            'query': keyword,
            'location': location,
            'companies_found': len(companies),
            'posts_found': len(posts),
            'results': [
                {
                    'company': name,
                    'posts': len(posts_list),
                    'platforms': list(set(p.platform for p in posts_list))
                }
                for name, posts_list in list(companies.items())[:10]
            ]
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('API_LEAD_GEN_PORT', '5001'))

    logger.info("=" * 50)
    logger.info("Lead Discovery Service v5.0")
    logger.info("=" * 50)
    logger.info("Real data sources only - no synthetic data")
    logger.info(f"Database configured: {bool(os.getenv('DATABASE_URL'))}")
    logger.info("=" * 50)
    logger.info("Endpoints:")
    logger.info(f"  GET  http://localhost:{port}/health")
    logger.info(f"  POST http://localhost:{port}/scrape-companies")
    logger.info(f"  POST http://localhost:{port}/discover-companies")
    logger.info(f"  POST http://localhost:{port}/discover-hiring-posts")
    logger.info(f"  POST http://localhost:{port}/crawl-hiring-posts")
    logger.info(f"  POST http://localhost:{port}/search-all-sources")
    logger.info(f"  POST http://localhost:{port}/search-by-platform")
    logger.info(f"  GET  http://localhost:{port}/quick-search?q=keyword&location=city")
    logger.info("=" * 50)

    app.run(
        host='0.0.0.0',
        port=port,
        debug=os.environ.get('FLASK_DEBUG', 'false').lower() == 'true'
    )
