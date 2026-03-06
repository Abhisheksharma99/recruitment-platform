#!/usr/bin/env python3
"""
Robust Direct LinkedIn Public Post Crawler (Single-File)
FIXES:
1. Increased resilience by prioritizing stable HTML elements (meta tags).
2. Randomly rotates User-Agents to mimic different browsers.
3. Enhanced Google search to extract links more reliably.
4. Robust error handling for anti-bot status codes (403, 999).
5. Improved post ID and numerical parsing.
"""

import os
import json
import time
import random
import requests
import logging
import re
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict, field
from datetime import datetime, timedelta
from flask import Flask, request, jsonify
from bs4 import BeautifulSoup
from urllib.parse import quote_plus

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(name)s - %(message)s'
)
logger = logging.getLogger('LNCrawler')

# --- Dataclasses ---

@dataclass
class HiringPost:
    """Public LinkedIn hiring post data"""
    post_id: str = ""
    author_name: str = ""
    author_title: str = ""
    company_name: str = ""
    post_content: str = ""
    post_url: str = ""
    posted_time: str = ""
    hiring_keywords: List[str] = field(default_factory=list)
    engagement_metrics: Dict = field(default_factory=dict)
    confidence_score: float = 0.0
    extracted_at: str = field(default_factory=lambda: datetime.now().isoformat())
    source: str = "linkedin_public"

# --- Crawler Class ---

class LinkedInDirectCrawler:
    """Direct crawler for public LinkedIn hiring posts"""

    def __init__(self):
        self.session = requests.Session()
        self.user_agents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0'
        ]
        self._set_random_headers()

        self.hiring_keywords = [
            "we are hiring", "we're hiring", "now hiring", "join our team",
            "we're looking for", "hiring now", "open position", "job opening",
            "seeking", "recruiting", "apply now", "send your resume"
        ]

    def _set_random_headers(self):
        """Sets random User-Agent and fakes a Google referrer."""
        self.session.headers.update({
            'User-Agent': random.choice(self.user_agents),
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'DNT': '1',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
            'Referer': 'https://www.google.com/'
        })

    def search_linkedin_posts_via_google(self, keywords: List[str], limit: int = 20) -> List[str]:
        """Search for LinkedIn posts using Google search"""
        linkedin_urls = []
        
        # Build comprehensive query
        query_parts = [f'"{k}"' for k in keywords[:3]]
        search_query = f'site:linkedin.com/posts OR site:linkedin.com/feed/update/ {" OR ".join(query_parts)}'
        google_url = f"https://www.google.com/search?q={quote_plus(search_query)}&num={limit}"

        try:
            logger.info(f"🔍 Searching Google for posts related to: {' / '.join(keywords[:3])}")
            self._set_random_headers()
            response = self.session.get(google_url, timeout=10)
            
            if response.status_code != 200:
                logger.error(f"❌ Google Search failed with status: {response.status_code}. You might be rate-limited by Google.")
                return []

            soup = BeautifulSoup(response.content, 'html.parser')
            
            # Extract URLs that start with /url?q= and contain linkedin.com/posts or /feed/update
            for link in soup.find_all('a', href=True):
                href = link['href']
                if href.startswith('/url?q='):
                    actual_url = href.split('/url?q=')[1].split('&')[0]
                    if 'linkedin.com' in actual_url and ('/posts/' in actual_url or '/feed/update/' in actual_url):
                        linkedin_urls.append(actual_url)
                
                if len(linkedin_urls) >= limit:
                    break
                    
            unique_urls = list(dict.fromkeys(linkedin_urls))[:limit]
            logger.info(f"✅ Found {len(unique_urls)} unique post URLs from Google.")
            return unique_urls

        except Exception as e:
            logger.error(f"❌ Error during Google search: {str(e)}")
            return []
        finally:
            time.sleep(random.uniform(2, 4))


    def extract_post_data(self, post_url: str) -> Optional[HiringPost]:
        """Extract data from a LinkedIn post URL"""
        try:
            logger.info(f"📄 Attempting to extract data from: {post_url}")
            
            self._set_random_headers() # Rotate User-Agent

            response = self.session.get(post_url, timeout=15)
            
            if response.status_code in [403, 999]:
                logger.error(f"❌ LinkedIn Anti-Bot Blocked Access (Status {response.status_code}) for {post_url}. IP is likely banned.")
                return None
            
            if response.status_code != 200:
                logger.warning(f"⚠️ Failed to access {post_url}: {response.status_code}")
                return None

            soup = BeautifulSoup(response.content, 'html.parser')

            # --- Extraction Logic (Resilience First) ---
            
            post_content = self._extract_post_content(soup)
            if not post_content:
                logger.debug(f"No usable content found for {post_url}. Skipping.")
                return None

            found_keywords = self._find_hiring_keywords(post_content)
            if not found_keywords:
                logger.debug(f"No strong hiring keywords found in {post_url}. Skipping.")
                return None

            author_name, author_title, company_name = self._extract_author_info(soup)
            engagement = self._extract_engagement_metrics(soup)
            confidence = self._calculate_confidence_score(post_content, found_keywords, engagement)
            
            hiring_post = HiringPost(
                post_id=self._generate_post_id(post_url),
                author_name=author_name,
                author_title=author_title,
                company_name=company_name,
                post_content=post_content[:1500],
                post_url=post_url,
                posted_time=self._extract_posted_time(soup),
                hiring_keywords=found_keywords,
                engagement_metrics=engagement,
                confidence_score=confidence
            )

            logger.info(f"✅ Extracted post from {company_name or 'Unknown'} (Score: {confidence:.2f})")
            return hiring_post

        except requests.exceptions.Timeout:
            logger.error(f"❌ Request timed out for {post_url}")
            return None
        except Exception as e:
            logger.error(f"❌ General error extracting post data from {post_url}: {type(e).__name__}: {str(e)}")
            return None

    def _extract_post_content(self, soup: BeautifulSoup) -> str:
        """Extract main post content (prioritizing stable meta tags)"""
        # 1. Primary: og:description meta tag (most stable)
        meta_desc = soup.find('meta', property='og:description')
        if meta_desc:
            content = meta_desc.get('content', '')
            if len(content) > 50:
                return content
        
        # 2. Fallback: Generic CSS selectors (least stable)
        selectors = [
            '.feed-shared-update-v2__description-text',
            '.attributed-text-segment-list__content',
            '.break-words',
            'span[dir="ltr"]' 
        ]

        for selector in selectors:
            content_elem = soup.select_one(selector)
            if content_elem:
                return content_elem.get_text(strip=True)

        return ""

    def _extract_author_info(self, soup: BeautifulSoup) -> tuple:
        """Extract author name, title, and company"""
        author_name = ""
        author_title = ""
        company_name = ""

        # 1. Primary: og:title meta tag
        meta_title = soup.find('meta', property='og:title')
        if meta_title:
            parts = meta_title.get('content', '').split(' on LinkedIn:')
            if parts: author_name = parts[0].strip()
        
        # 2. Fallback/Refinement: Scrape name, title, company
        try:
            # Scrape Name
            name_selectors = ['.feed-shared-actor__name', '[data-test-id="post-author-name"]']
            for selector in name_selectors:
                name_elem = soup.select_one(selector)
                if name_elem and name_elem.get_text(strip=True):
                    author_name = name_elem.get_text(strip=True)
                    break

            # Scrape Title/Company
            title_elem = soup.select_one('.feed-shared-actor__description, .feed-shared-actor__sub-description')
            if title_elem:
                title_text = title_elem.get_text(strip=True)
                author_title = title_text
                
                # Regex for "Title at Company"
                match = re.search(r' at\s+([^,.(]+)', title_text, re.IGNORECASE)
                if match: company_name = match.group(1).strip()
                
        except Exception as e:
            logger.debug(f"Error extracting author info: {str(e)}")

        return author_name, author_title, company_name

    def _extract_engagement_metrics(self, soup: BeautifulSoup) -> Dict:
        """Extract reactions and comments"""
        engagement = {'reactions': 0, 'comments': 0}

        try:
            # Extract Reactions
            reactions_elem = soup.select_one('.social-counts-reactions__count, .social-details-social-counts__reactions')
            if reactions_elem:
                engagement['reactions'] = self._parse_number_from_text(reactions_elem.get_text(strip=True))

            # Extract Comments
            comments_elem = soup.select_one('.social-counts-comments, [data-test-id="social-counts-comments"]')
            if comments_elem:
                engagement['comments'] = self._parse_number_from_text(comments_elem.get_text(strip=True))

        except Exception as e:
            logger.debug(f"Error extracting engagement: {str(e)}")

        return engagement

    def _extract_posted_time(self, soup: BeautifulSoup) -> str:
        """Extract when the post was made"""
        try:
            time_elem = soup.select_one('time[datetime]')
            if time_elem and time_elem.get('datetime'):
                return time_elem.get('datetime')
            
            # Fallback to current date
            return datetime.now().isoformat()
        except:
            return datetime.now().isoformat()

    def _parse_number_from_text(self, text: str) -> int:
        """Parse number from text like '1.2K reactions'"""
        try:
            clean_text = re.sub(r'[^\d.KMkm]', '', text)
            if not clean_text: return 0
            
            if 'K' in clean_text.upper():
                number = float(clean_text.upper().replace('K', ''))
                return int(number * 1000)
            elif 'M' in clean_text.upper():
                number = float(clean_text.upper().replace('M', ''))
                return int(number * 1000000)
            else:
                return int(float(clean_text))
        except:
            return 0

    def _find_hiring_keywords(self, content: str) -> List[str]:
        """Find hiring keywords in content"""
        content_lower = content.lower()
        return [k for k in self.hiring_keywords if k.lower() in content_lower]

    def _calculate_confidence_score(self, content: str, keywords: List[str], engagement: Dict) -> float:
        """Calculate confidence score for the hiring post"""
        score = 0.0
        score += len(keywords) * 0.08 # Max 0.96 for 12 keywords

        total_engagement = engagement.get('reactions', 0) + engagement.get('comments', 0)
        if total_engagement > 50: score += 0.04
        if total_engagement > 200: score += 0.08

        return min(score, 1.0)

    def _generate_post_id(self, url: str) -> str:
        """Generate a unique post ID from URL"""
        return f"linkedin_post_{abs(hash(url))}"

    def crawl_hiring_posts(self, custom_keywords: List[str] = None, limit: int = 15) -> List[HiringPost]:
        """Main method to crawl hiring posts"""
        search_keywords = custom_keywords or self.hiring_keywords[:5]

        logger.info(f"🚀 Starting direct LinkedIn crawl for hiring posts (Limit: {limit})")

        post_urls = self.search_linkedin_posts_via_google(search_keywords, limit * 2)

        if not post_urls:
            logger.warning("⚠️ No LinkedIn post URLs found from Google. Check Google rate limit or keywords.")
            return []

        hiring_posts = []
        for url in post_urls[:limit]:
            post_data = self.extract_post_data(url)
            if post_data and post_data.confidence_score > 0.1: # Lower threshold for more results
                hiring_posts.append(post_data)

            time.sleep(random.uniform(2, 5)) # Respectful backoff delay

        logger.info(f"✅ Successfully extracted {len(hiring_posts)} high-confidence hiring posts.")
        return hiring_posts

# --- Flask App ---
app = Flask(__name__)
crawler = LinkedInDirectCrawler()

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'service': 'linkedin_direct_crawler',
        'status': 'healthy',
        'version': '1.2 (Robust Single-File)',
        'method': 'direct_public_crawling',
        'keywords_monitored': len(crawler.hiring_keywords),
        'authentication_required': False,
        'warning': 'Reliability depends on LinkedIn anti-bot measures and IP status.'
    })

@app.route('/crawl-hiring-posts', methods=['POST'])
def crawl_hiring_posts_api():
    """Crawl LinkedIn for hiring posts"""
    try:
        data = request.get_json() or {}
        keywords = data.get('keywords', crawler.hiring_keywords[:3])
        limit = data.get('limit', 15)

        hiring_posts = crawler.crawl_hiring_posts(keywords, limit)

        return jsonify({
            'success': True,
            'posts': [asdict(post) for post in hiring_posts],
            'total_found': len(hiring_posts),
            'keywords_used': keywords,
            'message': f'Found {len(hiring_posts)} posts.'
        })

    except Exception as e:
        logger.error(f"❌ Error crawling hiring posts: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/search-companies-hiring', methods=['POST'])
def search_companies_hiring():
    """Get companies that are actively hiring"""
    try:
        data = request.get_json() or {}
        limit = data.get('limit', 10)

        hiring_posts = crawler.crawl_hiring_posts(limit=limit * 3)

        companies = {}
        for post in hiring_posts:
            if post.company_name and post.company_name.lower() not in ("unknown company", "unknown", ""):
                company_key = post.company_name.lower()
                if company_key not in companies:
                    companies[company_key] = {
                        'name': post.company_name,
                        'hiring_posts': 1,
                        'latest_post_url': post.post_url,
                        'confidence': post.confidence_score
                    }
                else:
                    companies[company_key]['hiring_posts'] += 1
                    # Update with higher confidence post info
                    if post.confidence_score > companies[company_key]['confidence']:
                        companies[company_key]['latest_post_url'] = post.post_url
                        companies[company_key]['confidence'] = post.confidence_score

        company_list = sorted(list(companies.values()), key=lambda x: (x['hiring_posts'], x['confidence']), reverse=True)[:limit]

        return jsonify({
            'success': True,
            'companies': company_list,
            'total_companies_found': len(company_list),
            'message': f'Found {len(company_list)} companies actively hiring.'
        })

    except Exception as e:
        logger.error(f"❌ Error searching companies: {str(e)}")
        return jsonify({'error': f'Internal Server Error: {str(e)}'}), 500

if __name__ == '__main__':
    logger.info("🚀 Robust LinkedIn Direct Crawler starting...")
    logger.info("📍 Health: http://localhost:5004/health")
    logger.info("📍 Crawl Hiring Posts: http://localhost:5004/crawl-hiring-posts (POST)")
    logger.info("📍 Search Companies Hiring: http://localhost:5004/search-companies-hiring (POST)")
    
    app.run(host='0.0.0.0', port=5004, debug=os.environ.get('FLASK_DEBUG', 'false').lower() == 'true')