#!/usr/bin/env python3
"""
LinkedIn Real-time Crawler
Finds job openings from LinkedIn posts with hiring keywords
Uses provided LinkedIn credentials for backend data collection
"""

import os
import json
import time
import random
import logging
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
from flask import Flask, request, jsonify

# Selenium imports
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.action_chains import ActionChains
from selenium.common.exceptions import TimeoutException, NoSuchElementException

# Load environment variables
from dotenv import load_dotenv
load_dotenv()

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class HiringPost:
    """LinkedIn hiring post data"""
    post_id: str = ""
    company_name: str = ""
    author_name: str = ""
    author_title: str = ""
    post_content: str = ""
    post_url: str = ""
    posted_time: str = ""
    engagement: Dict = None
    hiring_keywords: List[str] = None
    location: str = ""
    job_type: str = ""
    confidence_score: float = 0.0
    extracted_at: str = ""

    def __post_init__(self):
        if self.engagement is None:
            self.engagement = {'likes': 0, 'comments': 0, 'shares': 0}
        if self.hiring_keywords is None:
            self.hiring_keywords = []
        if self.extracted_at == "":
            self.extracted_at = datetime.now().isoformat()

class LinkedInRealtimeCrawler:
    """Real-time LinkedIn crawler for hiring posts"""

    def __init__(self):
        self.driver = None
        self.is_logged_in = False

        # LinkedIn credentials from environment
        self.linkedin_email = os.getenv('LINKEDIN_EMAIL')
        self.linkedin_password = os.getenv('LINKEDIN_PASSWORD')

        # Hiring keywords to search for
        self.hiring_keywords = [
            "we are hiring", "we're hiring", "now hiring", "join our team",
            "we're looking for", "looking for talented", "come join us",
            "hiring now", "open position", "job opening", "career opportunity",
            "join us", "we need", "seeking", "recruiting", "opportunity to join",
            "apply now", "send your resume", "interested candidates", "hiring immediately"
        ]

        # Anti-detection settings
        self.user_agents = [
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        ]

    def setup_driver(self, headless: bool = True):
        """Setup Chrome driver with stealth configuration"""
        try:
            chrome_options = Options()

            if headless:
                chrome_options.add_argument('--headless')

            # Stealth options
            chrome_options.add_argument(f'--user-agent={random.choice(self.user_agents)}')
            chrome_options.add_argument('--no-sandbox')
            chrome_options.add_argument('--disable-dev-shm-usage')
            chrome_options.add_argument('--disable-blink-features=AutomationControlled')
            chrome_options.add_experimental_option("excludeSwitches", ["enable-automation"])
            chrome_options.add_experimental_option('useAutomationExtension', False)
            chrome_options.add_argument('--window-size=1920,1080')

            self.driver = webdriver.Chrome(options=chrome_options)

            # Remove webdriver property
            self.driver.execute_script("Object.defineProperty(navigator, 'webdriver', {get: () => undefined})")

            logger.info("✅ Chrome driver setup completed")
            return True

        except Exception as e:
            logger.error(f"❌ Driver setup failed: {str(e)}")
            return False

    def login_to_linkedin(self):
        """Login to LinkedIn using credentials from environment"""
        try:
            if not self.linkedin_email or not self.linkedin_password:
                logger.error("❌ LinkedIn credentials not found in environment")
                return False

            logger.info("🔐 Logging into LinkedIn...")

            self.driver.get("https://www.linkedin.com/login")
            time.sleep(random.uniform(2, 4))

            # Enter email
            email_field = WebDriverWait(self.driver, 10).until(
                EC.presence_of_element_located((By.ID, "username"))
            )
            email_field.clear()
            email_field.send_keys(self.linkedin_email)
            time.sleep(random.uniform(1, 2))

            # Enter password
            password_field = self.driver.find_element(By.ID, "password")
            password_field.clear()
            password_field.send_keys(self.linkedin_password)
            time.sleep(random.uniform(1, 2))

            # Click login
            login_button = self.driver.find_element(By.XPATH, "//button[@type='submit']")
            login_button.click()

            # Wait for login
            time.sleep(5)

            # Check if logged in
            current_url = self.driver.current_url
            if "feed" in current_url or "mynetwork" in current_url:
                self.is_logged_in = True
                logger.info("✅ LinkedIn login successful")
                return True
            else:
                logger.error("❌ LinkedIn login failed")
                return False

        except Exception as e:
            logger.error(f"❌ Login error: {str(e)}")
            return False

    def search_hiring_posts(self, keywords: List[str] = None, limit: int = 20) -> List[HiringPost]:
        """Search for hiring posts on LinkedIn"""
        if not self.is_logged_in:
            logger.error("❌ Not logged in to LinkedIn")
            return []

        if keywords is None:
            keywords = self.hiring_keywords[:5]  # Use top 5 keywords

        hiring_posts = []

        try:
            for keyword in keywords:
                logger.info(f"🔍 Searching for posts with keyword: '{keyword}'")

                # Navigate to search
                search_url = f"https://www.linkedin.com/search/results/content/?keywords={keyword.replace(' ', '%20')}&origin=GLOBAL_SEARCH_HEADER"
                self.driver.get(search_url)
                time.sleep(random.uniform(3, 5))

                # Scroll to load more posts
                self._scroll_page(3)

                # Find post elements
                posts = self.driver.find_elements(By.CSS_SELECTOR, "[data-id^='urn:li:activity:']")

                for post_elem in posts[:5]:  # Limit per keyword
                    try:
                        hiring_post = self._extract_hiring_post(post_elem, keyword)
                        if hiring_post and hiring_post.confidence_score > 0.5:
                            hiring_posts.append(hiring_post)

                    except Exception as e:
                        logger.debug(f"Error extracting post: {str(e)}")
                        continue

                # Random delay between keywords
                time.sleep(random.uniform(2, 4))

                if len(hiring_posts) >= limit:
                    break

        except Exception as e:
            logger.error(f"❌ Error searching hiring posts: {str(e)}")

        logger.info(f"✅ Found {len(hiring_posts)} hiring posts")
        return hiring_posts[:limit]

    def _extract_hiring_post(self, post_element, search_keyword: str) -> Optional[HiringPost]:
        """Extract hiring post data from post element"""
        try:
            # Get post content
            content_elem = post_element.find_element(By.CSS_SELECTOR, ".feed-shared-text, .attributed-text-segment-list__content")
            content = content_elem.text if content_elem else ""

            # Check if content contains hiring keywords
            content_lower = content.lower()
            found_keywords = []
            for keyword in self.hiring_keywords:
                if keyword.lower() in content_lower:
                    found_keywords.append(keyword)

            if not found_keywords:
                return None

            # Get author info
            author_elem = post_element.find_element(By.CSS_SELECTOR, ".feed-shared-actor__name")
            author_name = author_elem.text if author_elem else ""

            # Get author title
            title_elem = post_element.find_element(By.CSS_SELECTOR, ".feed-shared-actor__description")
            author_title = title_elem.text if title_elem else ""

            # Get company name (from author title or content)
            company_name = self._extract_company_name(author_title, content)

            # Get post URL
            post_url_elem = post_element.find_element(By.CSS_SELECTOR, ".feed-shared-control-menu__trigger")
            post_url = post_url_elem.get_attribute("href") if post_url_elem else ""

            # Get engagement metrics
            engagement = self._extract_engagement(post_element)

            # Calculate confidence score
            confidence = self._calculate_confidence(content, found_keywords, engagement)

            hiring_post = HiringPost(
                post_id=f"post_{random.randint(1000, 9999)}",
                company_name=company_name,
                author_name=author_name,
                author_title=author_title,
                post_content=content[:500],  # Limit content length
                post_url=post_url,
                posted_time=datetime.now().strftime("%Y-%m-%d"),
                engagement=engagement,
                hiring_keywords=found_keywords,
                confidence_score=confidence
            )

            return hiring_post

        except Exception as e:
            logger.debug(f"Error extracting post: {str(e)}")
            return None

    def _extract_company_name(self, author_title: str, content: str) -> str:
        """Extract company name from author title or content"""
        # Try to extract from author title (e.g., "CEO at Company Name")
        if " at " in author_title:
            return author_title.split(" at ")[-1].strip()
        elif " @ " in author_title:
            return author_title.split(" @ ")[-1].strip()

        # Try to extract from content
        content_words = content.split()
        for i, word in enumerate(content_words):
            if word.lower() in ["at", "@"] and i + 1 < len(content_words):
                return content_words[i + 1].strip()

        return "Unknown Company"

    def _extract_engagement(self, post_element) -> Dict[str, int]:
        """Extract engagement metrics from post"""
        engagement = {'likes': 0, 'comments': 0, 'shares': 0}

        try:
            # Get likes
            likes_elem = post_element.find_element(By.CSS_SELECTOR, ".social-counts-reactions__count")
            if likes_elem:
                likes_text = likes_elem.text.replace(',', '')
                engagement['likes'] = int(''.join(filter(str.isdigit, likes_text)) or 0)

            # Get comments
            comments_elem = post_element.find_element(By.CSS_SELECTOR, ".social-counts-comments")
            if comments_elem:
                comments_text = comments_elem.text.replace(',', '')
                engagement['comments'] = int(''.join(filter(str.isdigit, comments_text)) or 0)

        except:
            pass

        return engagement

    def _calculate_confidence(self, content: str, keywords: List[str], engagement: Dict) -> float:
        """Calculate confidence score for hiring post"""
        score = 0.0

        # Keyword relevance (0.4 max)
        score += len(keywords) * 0.1

        # Content quality (0.3 max)
        if len(content) > 100:
            score += 0.1
        if any(word in content.lower() for word in ['position', 'role', 'job', 'career']):
            score += 0.1
        if any(word in content.lower() for word in ['apply', 'resume', 'cv', 'application']):
            score += 0.1

        # Engagement (0.3 max)
        total_engagement = engagement.get('likes', 0) + engagement.get('comments', 0)
        if total_engagement > 10:
            score += 0.1
        if total_engagement > 50:
            score += 0.1
        if total_engagement > 100:
            score += 0.1

        return min(score, 1.0)

    def _scroll_page(self, scrolls: int = 3):
        """Scroll page to load more content"""
        for i in range(scrolls):
            self.driver.execute_script("window.scrollTo(0, document.body.scrollHeight);")
            time.sleep(random.uniform(2, 4))

    def close_driver(self):
        """Close the browser driver"""
        if self.driver:
            self.driver.quit()
            logger.info("🔒 Browser closed")

# Flask App
app = Flask(__name__)
crawler = LinkedInRealtimeCrawler()

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'service': 'linkedin_realtime_crawler',
        'status': 'healthy',
        'version': '1.0',
        'linkedin_configured': bool(crawler.linkedin_email and crawler.linkedin_password),
        'keywords_monitored': len(crawler.hiring_keywords),
        'capabilities': ['hiring_post_search', 'real_time_monitoring', 'keyword_detection']
    })

@app.route('/start-session', methods=['POST'])
def start_session():
    """Start LinkedIn session"""
    try:
        data = request.get_json() or {}
        headless = data.get('headless', True)

        if not crawler.setup_driver(headless=headless):
            return jsonify({'error': 'Failed to setup browser'}), 500

        if not crawler.login_to_linkedin():
            return jsonify({'error': 'LinkedIn login failed'}), 401

        return jsonify({
            'success': True,
            'message': 'LinkedIn session started successfully',
            'logged_in': True
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/search-hiring-posts', methods=['POST'])
def search_hiring_posts():
    """Search for hiring posts with keywords"""
    try:
        data = request.get_json() or {}
        keywords = data.get('keywords', crawler.hiring_keywords[:3])
        limit = data.get('limit', 20)

        if not crawler.is_logged_in:
            return jsonify({'error': 'Not logged in. Call /start-session first'}), 401

        hiring_posts = crawler.search_hiring_posts(keywords, limit)

        return jsonify({
            'success': True,
            'posts': [asdict(post) for post in hiring_posts],
            'total_found': len(hiring_posts),
            'keywords_used': keywords,
            'message': f'Found {len(hiring_posts)} hiring posts'
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/close-session', methods=['POST'])
def close_session():
    """Close LinkedIn session"""
    try:
        crawler.close_driver()
        crawler.is_logged_in = False

        return jsonify({
            'success': True,
            'message': 'LinkedIn session closed'
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    logger.info("🚀 LinkedIn Real-time Crawler starting...")
    logger.info("📍 Health: http://localhost:5003/health")
    logger.info("📍 Start Session: http://localhost:5003/start-session")
    logger.info("📍 Search Hiring Posts: http://localhost:5003/search-hiring-posts")
    logger.info("📍 Close Session: http://localhost:5003/close-session")
    logger.info("🔍 Monitors LinkedIn for hiring keywords in real-time")

    app.run(host='0.0.0.0', port=5003, debug=True)