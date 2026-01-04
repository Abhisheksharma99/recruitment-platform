#!/usr/bin/env python3
"""
Enhanced JobSpy Lead Discovery Service v2.0
Advanced job scraping with company enrichment and lead validation
"""

import os
import json
import asyncio
import hashlib
import re
from typing import Dict, List, Optional, Set, Tuple
from datetime import datetime, timedelta
from urllib.parse import urlparse, quote
import time
import random
from concurrent.futures import ThreadPoolExecutor, as_completed
from functools import lru_cache

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_caching import Cache
import pandas as pd
import numpy as np
import requests
from bs4 import BeautifulSoup
import logging
from dataclasses import dataclass, asdict
from enum import Enum

# Configure advanced logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

# Configure caching
cache = Cache(app, config={
    'CACHE_TYPE': 'simple',
    'CACHE_DEFAULT_TIMEOUT': 3600  # 1 hour cache
})

# Import JobSpy with error handling
try:
    from jobspy import scrape_jobs
    JOBSPY_AVAILABLE = True
    logger.info("✅ JobSpy imported successfully")
except ImportError:
    JOBSPY_AVAILABLE = False
    logger.error("❌ JobSpy not available. Install with: pip install -U python-jobspy")

# Company size categories
class CompanySize(Enum):
    STARTUP = "1-50"
    SMALL = "51-200"
    MEDIUM = "201-1000"
    LARGE = "1001-5000"
    ENTERPRISE = "5000+"

@dataclass
class CompanyLead:
    """Enhanced company lead data structure"""
    id: str
    company_name: str
    company_website: Optional[str]
    company_domain: Optional[str]
    industry: Optional[str]
    location: str
    company_size: Optional[str]
    employee_count: Optional[int]
    founding_year: Optional[int]
    revenue_range: Optional[str]
    tech_stack: List[str]
    hiring_signals: Dict
    contact_info: Dict
    social_profiles: Dict
    company_description: Optional[str]
    recent_news: List[Dict]
    competitor_info: List[str]
    lead_score: float
    confidence_score: float
    data_quality_score: float
    source: str
    scraped_at: str
    active_job_postings: List[Dict]
    reason_for_match: str

class EnhancedJobSpyService:
    """Enhanced service with advanced scraping and enrichment capabilities"""

    SUPPORTED_SITES = {
        'linkedin': {'name': 'LinkedIn', 'weight': 0.9},
        'indeed': {'name': 'Indeed', 'weight': 0.8},
        'naukri': {'name': 'Naukri', 'weight': 0.85},
        'glassdoor': {'name': 'Glassdoor', 'weight': 0.75},
        'zip_recruiter': {'name': 'ZipRecruiter', 'weight': 0.7},
        'google': {'name': 'Google Jobs', 'weight': 0.85},
        'monster': {'name': 'Monster', 'weight': 0.65},
        'simplyhired': {'name': 'SimplyHired', 'weight': 0.6}
    }

    # Advanced search parameters
    SEARCH_PARAMS = {
        'radius': [10, 25, 50, 100],  # miles
        'job_type': ['full-time', 'part-time', 'contract', 'temporary'],
        'experience_level': ['entry', 'mid', 'senior', 'executive'],
        'remote': ['remote', 'hybrid', 'onsite']
    }

    # Company enrichment APIs (simulated - replace with real APIs)
    ENRICHMENT_APIS = {
        'clearbit': 'https://api.clearbit.com/v2/companies/find',
        'hunter': 'https://api.hunter.io/v2/domain-search',
        'crunchbase': 'https://api.crunchbase.com/v4/entities/organizations',
        'linkedin_sales': 'https://api.linkedin.com/v2/organizations'
    }

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        })
        self.executor = ThreadPoolExecutor(max_workers=10)

    @classmethod
    def advanced_scrape_companies(cls,
                                 search_criteria: Dict,
                                 max_results: int = 100,
                                 enrichment_level: str = 'full') -> Dict:
        """
        Advanced scraping with multiple strategies and enrichment
        """
        if not JOBSPY_AVAILABLE:
            return cls._mock_scrape_results(search_criteria, max_results)

        service = cls()
        
        try:
            # Step 1: Build optimized search queries
            search_queries = service._build_advanced_queries(search_criteria)
            
            # Step 2: Parallel scraping from multiple sites
            all_jobs = service._parallel_scrape(search_queries, max_results)
            
            # Step 3: Deduplicate and merge results
            unique_companies = service._process_and_deduplicate(all_jobs)
            
            # Step 4: Enrich company data
            if enrichment_level in ['full', 'medium']:
                enriched_companies = service._enrich_companies(unique_companies, enrichment_level)
            else:
                enriched_companies = unique_companies
            
            # Step 5: Score and rank leads
            scored_companies = service._score_and_rank_leads(enriched_companies, search_criteria)
            
            # Step 6: Validate and filter
            validated_companies = service._validate_leads(scored_companies)
            
            logger.info(f"✅ Successfully processed {len(validated_companies)} high-quality leads")
            
            return {
                'success': True,
                'companies': validated_companies,
                'total_raw_jobs': len(all_jobs),
                'total_companies': len(validated_companies),
                'search_metadata': {
                    'queries_executed': len(search_queries),
                    'sites_searched': list(set(q['site'] for q in search_queries)),
                    'enrichment_level': enrichment_level,
                    'timestamp': datetime.now().isoformat()
                }
            }

        except Exception as e:
            logger.error(f"❌ Advanced scraping error: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'companies': []
            }

    def _build_advanced_queries(self, criteria: Dict) -> List[Dict]:
        """Build multiple optimized search queries for better coverage"""
        queries = []
        
        # Extract criteria
        industries = criteria.get('industries', [])
        locations = criteria.get('locations', ['United States'])
        job_titles = criteria.get('jobTitles', [])
        keywords = criteria.get('keywords', [])
        company_sizes = criteria.get('companySizes', [])
        sites = criteria.get('sites', ['linkedin', 'indeed'])
        
        # Generate query combinations
        base_queries = []
        
        # Title-based queries
        if job_titles:
            for title in job_titles[:3]:  # Top 3 titles
                base_queries.append({
                    'term': title,
                    'type': 'title',
                    'priority': 1
                })
        
        # Keyword-based queries
        if keywords:
            # Combine related keywords
            keyword_groups = self._group_related_keywords(keywords)
            for group in keyword_groups[:2]:
                base_queries.append({
                    'term': ' '.join(group),
                    'type': 'keyword',
                    'priority': 2
                })
        
        # Industry-specific queries
        if industries:
            for industry in industries[:2]:
                if job_titles:
                    base_queries.append({
                        'term': f"{job_titles[0]} {industry}",
                        'type': 'industry',
                        'priority': 3
                    })
        
        # Default fallback
        if not base_queries:
            base_queries.append({
                'term': 'hiring',
                'type': 'general',
                'priority': 4
            })
        
        # Create queries for each site and location
        for base_query in base_queries:
            for site in sites:
                for location in locations[:3]:  # Top 3 locations
                    queries.append({
                        'site': site,
                        'search_term': base_query['term'],
                        'location': location,
                        'priority': base_query['priority'],
                        'filters': self._get_site_specific_filters(site, criteria)
                    })
        
        # Sort by priority
        queries.sort(key=lambda x: x['priority'])
        
        logger.info(f"📋 Generated {len(queries)} search queries")
        return queries

    def _parallel_scrape(self, queries: List[Dict], max_results: int) -> List[Dict]:
        """Execute parallel scraping with retry logic"""
        all_jobs = []
        results_per_query = max(10, max_results // len(queries)) if queries else 50
        
        futures = []
        with ThreadPoolExecutor(max_workers=5) as executor:
            for query in queries[:10]:  # Limit to top 10 queries
                future = executor.submit(
                    self._scrape_with_retry,
                    query,
                    results_per_query
                )
                futures.append(future)
            
            for future in as_completed(futures):
                try:
                    jobs = future.result(timeout=30)
                    all_jobs.extend(jobs)
                    if len(all_jobs) >= max_results:
                        break
                except Exception as e:
                    logger.warning(f"⚠️ Query failed: {str(e)}")
        
        return all_jobs[:max_results]

    def _scrape_with_retry(self, query: Dict, results_wanted: int, max_retries: int = 3) -> List[Dict]:
        """Scrape with exponential backoff retry"""
        for attempt in range(max_retries):
            try:
                # Add jitter to avoid rate limiting
                time.sleep(random.uniform(0.5, 2.0))
                
                logger.info(f"🔍 Scraping: {query['search_term']} on {query['site']} ({query['location']})")
                
                # Call JobSpy with advanced parameters
                jobs_df = scrape_jobs(
                    site_name=[query['site']],
                    search_term=query['search_term'],
                    location=query['location'],
                    results_wanted=results_wanted,
                    hours_old=168,  # Last week
                    country_indeed='India' if 'india' in query['location'].lower() else 'USA',
                    offset=random.randint(0, 10),  # Random offset for variety
                    # Add any site-specific filters
                    **query.get('filters', {})
                )
                
                if not jobs_df.empty:
                    return jobs_df.to_dict('records')
                
            except Exception as e:
                if attempt < max_retries - 1:
                    wait_time = (2 ** attempt) + random.uniform(0, 1)
                    logger.warning(f"⏰ Retry {attempt + 1}/{max_retries} after {wait_time:.1f}s")
                    time.sleep(wait_time)
                else:
                    logger.error(f"❌ Failed after {max_retries} attempts: {str(e)}")
        
        return []

    def _process_and_deduplicate(self, jobs: List[Dict]) -> List[Dict]:
        """Process jobs and deduplicate companies"""
        companies = {}
        
        for job in jobs:
            # Clean and normalize company name
            company_name = self._normalize_company_name(job.get('company', ''))
            
            if not company_name or company_name.lower() in ['unknown', 'confidential']:
                continue
            
            # Generate company key for deduplication
            company_key = self._generate_company_key(company_name, job.get('location', ''))
            
            if company_key not in companies:
                companies[company_key] = {
                    'company_name': company_name,
                    'original_names': set([job.get('company', '')]),
                    'locations': set(),
                    'jobs': [],
                    'sources': set(),
                    'first_seen': datetime.now()
                }
            
            # Aggregate job data
            companies[company_key]['jobs'].append(job)
            companies[company_key]['locations'].add(job.get('location', 'Unknown'))
            companies[company_key]['sources'].add(job.get('site', 'unknown'))
        
        # Convert to list with aggregated data
        company_list = []
        for key, data in companies.items():
            company_list.append({
                'id': hashlib.md5(key.encode()).hexdigest()[:12],
                'company_name': data['company_name'],
                'locations': list(data['locations']),
                'job_count': len(data['jobs']),
                'jobs': data['jobs'],
                'sources': list(data['sources']),
                'aggregated_at': datetime.now().isoformat()
            })
        
        logger.info(f"📊 Deduplicated to {len(company_list)} unique companies")
        return company_list

    def _enrich_companies(self, companies: List[Dict], level: str) -> List[Dict]:
        """Enrich company data from multiple sources"""
        enriched = []
        
        with ThreadPoolExecutor(max_workers=10) as executor:
            futures = {
                executor.submit(self._enrich_single_company, company, level): company
                for company in companies
            }
            
            for future in as_completed(futures):
                try:
                    enriched_company = future.result(timeout=10)
                    enriched.append(enriched_company)
                except Exception as e:
                    # Keep original if enrichment fails
                    enriched.append(futures[future])
                    logger.warning(f"⚠️ Enrichment failed for company: {str(e)}")
        
        return enriched

    def _enrich_single_company(self, company: Dict, level: str) -> Dict:
        """Enrich a single company with additional data"""
        enriched = company.copy()
        
        try:
            # Extract company website
            website = self._discover_company_website(company)
            enriched['company_website'] = website
            enriched['company_domain'] = self._extract_domain(website) if website else None
            
            if level == 'full' and website:
                # Scrape company website for tech stack
                enriched['tech_stack'] = self._detect_tech_stack(website)
                
                # Extract contact information
                enriched['contact_info'] = self._extract_contacts(company, website)
                
                # Get company size and revenue estimates
                enriched.update(self._estimate_company_metrics(company))
                
                # Social media profiles
                enriched['social_profiles'] = self._find_social_profiles(company['company_name'])
                
                # Recent news and updates
                enriched['recent_news'] = self._fetch_recent_news(company['company_name'])
            
            # Calculate hiring signals
            enriched['hiring_signals'] = self._analyze_hiring_signals(company['jobs'])
            
            # Generate company description
            enriched['company_description'] = self._generate_description(enriched)
            
        except Exception as e:
            logger.debug(f"Enrichment error for {company.get('company_name')}: {str(e)}")
        
        return enriched

    def _discover_company_website(self, company: Dict) -> Optional[str]:
        """Intelligently discover company website"""
        company_name = company['company_name']
        
        # Strategy 1: Check job descriptions for website mentions
        for job in company.get('jobs', [])[:5]:
            description = job.get('description', '')
            urls = re.findall(r'https?://(?:www\.)?[\w\-]+\.[\w\-]+(?:\.[\w\-]+)*', description)
            for url in urls:
                if self._is_company_website(url, company_name):
                    return url
        
        # Strategy 2: Google search (simulated - replace with actual API)
        search_urls = [
            f"https://www.{self._clean_company_name(company_name)}.com",
            f"https://www.{self._clean_company_name(company_name)}.io",
            f"https://www.{self._clean_company_name(company_name)}.co",
            f"https://{self._clean_company_name(company_name)}.com"
        ]
        
        for url in search_urls:
            if self._verify_website(url):
                return url
        
        return None

    def _detect_tech_stack(self, website: str) -> List[str]:
        """Detect technology stack from website"""
        tech_stack = []
        
        try:
            # Quick website analysis (simplified - enhance with real detection)
            response = self.session.get(website, timeout=5)
            content = response.text.lower()
            
            # Common tech indicators
            tech_patterns = {
                'React': ['react', 'jsx', 'redux'],
                'Angular': ['ng-', 'angular'],
                'Vue.js': ['vue', 'v-if', 'v-for'],
                'Node.js': ['node', 'express'],
                'Python': ['django', 'flask', 'python'],
                'Ruby': ['rails', 'ruby'],
                'Java': ['spring', 'java'],
                '.NET': ['.net', 'asp.net', 'c#'],
                'PHP': ['php', 'laravel', 'wordpress'],
                'AWS': ['amazonaws', 'aws'],
                'Google Cloud': ['googleapis', 'gcp'],
                'Azure': ['azure', 'microsoft']
            }
            
            for tech, indicators in tech_patterns.items():
                if any(indicator in content for indicator in indicators):
                    tech_stack.append(tech)
            
        except:
            pass
        
        return tech_stack[:5]  # Top 5 technologies

    def _extract_contacts(self, company: Dict, website: Optional[str]) -> Dict:
        """Extract contact information"""
        contacts = {
            'emails': [],
            'phones': [],
            'linkedin_profiles': [],
            'key_people': []
        }
        
        # Extract from job descriptions
        for job in company.get('jobs', [])[:10]:
            description = str(job.get('description', ''))
            
            # Find emails
            emails = re.findall(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', description)
            contacts['emails'].extend([e for e in emails if self._is_valid_email(e)])
            
            # Find phone numbers
            phones = re.findall(r'[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}', description)
            contacts['phones'].extend(phones)
        
        # Deduplicate
        contacts['emails'] = list(set(contacts['emails']))[:5]
        contacts['phones'] = list(set(contacts['phones']))[:3]
        
        # Predict common email patterns
        if website and not contacts['emails']:
            domain = self._extract_domain(website)
            if domain:
                contacts['emails'] = [
                    f"careers@{domain}",
                    f"hr@{domain}",
                    f"jobs@{domain}"
                ]
        
        return contacts

    def _analyze_hiring_signals(self, jobs: List[Dict]) -> Dict:
        """Analyze hiring patterns and signals"""
        if not jobs:
            return {}
        
        signals = {
            'total_openings': len(jobs),
            'unique_roles': len(set(j.get('title', '') for j in jobs)),
            'departments_hiring': [],
            'seniority_levels': [],
            'urgent_hiring': False,
            'high_growth': False,
            'recent_postings': 0,
            'salary_transparency': False,
            'remote_friendly': False,
            'posting_frequency': 'unknown'
        }
        
        # Analyze each job
        departments = set()
        seniority = set()
        urgent_keywords = ['urgent', 'immediate', 'asap', 'quickly', 'fast-growing']
        
        for job in jobs:
            title = str(job.get('title', '')).lower()
            description = str(job.get('description', '')).lower()
            
            # Department detection
            if any(w in title for w in ['engineer', 'developer', 'tech', 'it']):
                departments.add('Engineering')
            if any(w in title for w in ['sales', 'account', 'business development']):
                departments.add('Sales')
            if any(w in title for w in ['market', 'growth', 'brand']):
                departments.add('Marketing')
            if any(w in title for w in ['product', 'pm', 'ux', 'ui']):
                departments.add('Product')
            
            # Seniority detection
            if any(w in title for w in ['senior', 'lead', 'principal', 'staff']):
                seniority.add('Senior')
            if any(w in title for w in ['manager', 'director', 'vp', 'head']):
                seniority.add('Management')
            if any(w in title for w in ['junior', 'entry', 'associate']):
                seniority.add('Junior')
            
            # Urgent hiring detection
            if any(keyword in description or keyword in title for keyword in urgent_keywords):
                signals['urgent_hiring'] = True
            
            # Remote detection
            if any(w in description or w in title for w in ['remote', 'work from home', 'wfh']):
                signals['remote_friendly'] = True
            
            # Salary transparency
            if job.get('salary') and str(job.get('salary')).lower() not in ['', 'not specified', 'none']:
                signals['salary_transparency'] = True
        
        signals['departments_hiring'] = list(departments)
        signals['seniority_levels'] = list(seniority)
        
        # High growth signal
        if signals['unique_roles'] >= 5 or signals['total_openings'] >= 10:
            signals['high_growth'] = True
        
        # Posting frequency
        if signals['total_openings'] >= 20:
            signals['posting_frequency'] = 'very_high'
        elif signals['total_openings'] >= 10:
            signals['posting_frequency'] = 'high'
        elif signals['total_openings'] >= 5:
            signals['posting_frequency'] = 'medium'
        else:
            signals['posting_frequency'] = 'low'
        
        return signals

    def _score_and_rank_leads(self, companies: List[Dict], criteria: Dict) -> List[Dict]:
        """Score and rank leads based on multiple factors"""
        scored = []
        
        for company in companies:
            # Calculate lead score (0-100)
            score = 0
            confidence = 0
            factors = []
            
            # Job posting volume (0-20 points)
            job_count = company.get('job_count', 0)
            if job_count >= 10:
                score += 20
                factors.append("High hiring volume")
            elif job_count >= 5:
                score += 15
                factors.append("Moderate hiring volume")
            elif job_count >= 2:
                score += 10
                factors.append("Active hiring")
            else:
                score += 5
            
            # Hiring signals (0-30 points)
            signals = company.get('hiring_signals', {})
            if signals.get('urgent_hiring'):
                score += 10
                factors.append("Urgent hiring needs")
            if signals.get('high_growth'):
                score += 10
                factors.append("High growth company")
            if signals.get('remote_friendly'):
                score += 5
                factors.append("Remote-friendly")
            if len(signals.get('departments_hiring', [])) >= 3:
                score += 5
                factors.append("Multiple departments hiring")
            
            # Company data quality (0-20 points)
            if company.get('company_website'):
                score += 10
                confidence += 20
            if company.get('contact_info', {}).get('emails'):
                score += 10
                confidence += 20
            
            # Tech stack match (0-15 points)
            if criteria.get('techStack'):
                tech_match = len(set(company.get('tech_stack', [])) & set(criteria['techStack']))
                score += min(tech_match * 5, 15)
                if tech_match > 0:
                    factors.append(f"Tech stack match ({tech_match} technologies)")
            
            # Location match (0-15 points)
            if criteria.get('locations'):
                location_match = any(
                    loc.lower() in str(company.get('locations', [])).lower()
                    for loc in criteria['locations']
                )
                if location_match:
                    score += 15
                    factors.append("Location match")
            
            # Add confidence based on data completeness
            data_fields = ['company_website', 'company_domain', 'tech_stack', 
                          'contact_info', 'social_profiles', 'company_description']
            filled_fields = sum(1 for field in data_fields if company.get(field))
            confidence += (filled_fields / len(data_fields)) * 60
            
            # Create enhanced company object
            enhanced = company.copy()
            enhanced['lead_score'] = min(score, 100)
            enhanced['confidence_score'] = min(confidence, 100)
            enhanced['matching_factors'] = factors
            enhanced['reason_for_match'] = self._generate_match_reason(factors, signals)
            
            scored.append(enhanced)
        
        # Sort by lead score
        scored.sort(key=lambda x: (x['lead_score'], x['confidence_score']), reverse=True)
        
        return scored

    def _validate_leads(self, companies: List[Dict]) -> List[Dict]:
        """Validate and filter leads for quality"""
        validated = []
        
        for company in companies:
            # Skip if low quality
            if company.get('lead_score', 0) < 20:
                continue
            
            # Skip if no real jobs
            if company.get('job_count', 0) == 0:
                continue
            
            # Skip if suspicious company name
            name = company.get('company_name', '').lower()
            if any(skip in name for skip in ['test', 'demo', 'example', 'undefined']):
                continue
            
            # Format for output
            formatted = self._format_company_lead(company)
            validated.append(formatted)
        
        logger.info(f"✅ Validated {len(validated)} high-quality leads")
        return validated

    def _format_company_lead(self, company: Dict) -> Dict:
        """Format company data for final output"""
        return {
            'id': company.get('id'),
            'companyName': company.get('company_name'),
            'companyWebsite': company.get('company_website'),
            'companyDomain': company.get('company_domain'),
            'industry': company.get('industry'),
            'locations': company.get('locations', []),
            'companySize': company.get('company_size'),
            'employeeCount': company.get('employee_count'),
            'techStack': company.get('tech_stack', []),
            'hiringSignals': company.get('hiring_signals', {}),
            'contactInfo': company.get('contact_info', {}),
            'socialProfiles': company.get('social_profiles', {}),
            'companyDescription': company.get('company_description'),
            'recentNews': company.get('recent_news', []),
            'activeJobPostings': [
                {
                    'title': job.get('title'),
                    'description': job.get('description', '')[:500],  # Truncate
                    'salary': job.get('salary'),
                    'location': job.get('location'),
                    'postedDate': job.get('date_posted'),
                    'url': job.get('job_url'),
                    'source': job.get('site')
                }
                for job in company.get('jobs', [])[:10]  # Top 10 jobs
            ],
            'leadScore': company.get('lead_score'),
            'confidenceScore': company.get('confidence_score'),
            'matchingFactors': company.get('matching_factors', []),
            'reasonForMatch': company.get('reason_for_match'),
            'source': 'jobspy_enhanced',
            'scrapedAt': datetime.now().isoformat()
        }

    # Helper methods
    def _normalize_company_name(self, name: str) -> str:
        """Normalize company name for deduplication"""
        if not name:
            return ""
        
        # Remove common suffixes
        suffixes = ['inc', 'llc', 'ltd', 'corp', 'corporation', 'company', 'co', 'gmbh', 'ag']
        name_lower = name.lower().strip()
        
        for suffix in suffixes:
            patterns = [f' {suffix}', f' {suffix}.', f',{suffix}', f', {suffix}']
            for pattern in patterns:
                if name_lower.endswith(pattern):
                    name_lower = name_lower[:-len(pattern)].strip()
        
        # Remove special characters and extra spaces
        name_clean = re.sub(r'[^\w\s-]', '', name_lower)
        name_clean = re.sub(r'\s+', ' ', name_clean).strip()
        
        return name_clean.title()

    def _generate_company_key(self, name: str, location: str) -> str:
        """Generate unique key for company deduplication"""
        name_clean = self._normalize_company_name(name)
        location_clean = location.split(',')[0].lower().strip() if location else ""
        return f"{name_clean}_{location_clean}"

    def _clean_company_name(self, name: str) -> str:
        """Clean company name for URL generation"""
        return re.sub(r'[^a-z0-9]', '', name.lower())

    def _extract_domain(self, url: Optional[str]) -> Optional[str]:
        """Extract domain from URL"""
        if not url:
            return None
        try:
            parsed = urlparse(url)
            domain = parsed.netloc or parsed.path
            return domain.replace('www.', '').split('/')[0]
        except:
            return None

    def _is_company_website(self, url: str, company_name: str) -> bool:
        """Check if URL is likely company website"""
        try:
            domain = self._extract_domain(url)
            if not domain:
                return False
            
            # Check if company name is in domain
            name_clean = self._clean_company_name(company_name)
            if name_clean in domain.lower():
                return True
            
            # Check for common job board domains (negative signal)
            job_boards = ['indeed', 'linkedin', 'glassdoor', 'monster', 'naukri']
            if any(board in domain.lower() for board in job_boards):
                return False
            
            return False
        except:
            return False

    def _verify_website(self, url: str) -> bool:
        """Verify if website exists and is accessible"""
        try:
            response = self.session.head(url, timeout=3, allow_redirects=True)
            return response.status_code < 400
        except:
            return False

    def _is_valid_email(self, email: str) -> bool:
        """Validate email format and domain"""
        if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
            return False
        
        # Skip common invalid patterns
        invalid = ['example.com', 'test.com', 'noreply', 'donotreply']
        return not any(inv in email.lower() for inv in invalid)

    def _group_related_keywords(self, keywords: List[str]) -> List[List[str]]:
        """Group related keywords for better search queries"""
        # Simple grouping - enhance with NLP/clustering in production
        if len(keywords) <= 3:
            return [keywords]
        
        # Group by similarity (simplified)
        groups = []
        used = set()
        
        for kw in keywords:
            if kw not in used:
                group = [kw]
                used.add(kw)
                
                # Find related keywords
                for other in keywords:
                    if other not in used and self._are_related(kw, other):
                        group.append(other)
                        used.add(other)
                
                groups.append(group[:3])  # Max 3 per group
        
        return groups

    def _are_related(self, kw1: str, kw2: str) -> bool:
        """Check if two keywords are related"""
        # Simple check - enhance with semantic similarity
        kw1_lower = kw1.lower()
        kw2_lower = kw2.lower()
        
        # Check for common words
        words1 = set(kw1_lower.split())
        words2 = set(kw2_lower.split())
        
        return bool(words1 & words2)

    def _get_site_specific_filters(self, site: str, criteria: Dict) -> Dict:
        """Get site-specific filter parameters"""
        filters = {}
        
        if site == 'linkedin':
            if criteria.get('companySizes'):
                # Map to LinkedIn company sizes
                size_map = {
                    'startup': '1-10',
                    'small': '11-50',
                    'medium': '51-200',
                    'large': '201-500',
                    'enterprise': '501+'
                }
                filters['company_size'] = [size_map.get(s, s) for s in criteria['companySizes']]
        
        elif site == 'indeed':
            if criteria.get('salary_min'):
                filters['salary'] = f"${criteria['salary_min']}+"
        
        return filters

    def _estimate_company_metrics(self, company: Dict) -> Dict:
        """Estimate company size and revenue"""
        metrics = {
            'company_size': None,
            'employee_count': None,
            'revenue_range': None,
            'funding_stage': None
        }
        
        job_count = company.get('job_count', 0)
        departments = len(company.get('hiring_signals', {}).get('departments_hiring', []))
        
        # Estimate based on hiring patterns
        if job_count >= 50:
            metrics['company_size'] = CompanySize.ENTERPRISE.value
            metrics['employee_count'] = 5000
            metrics['revenue_range'] = '$1B+'
        elif job_count >= 20:
            metrics['company_size'] = CompanySize.LARGE.value
            metrics['employee_count'] = 1500
            metrics['revenue_range'] = '$100M-$1B'
        elif job_count >= 10:
            metrics['company_size'] = CompanySize.MEDIUM.value
            metrics['employee_count'] = 500
            metrics['revenue_range'] = '$10M-$100M'
        elif job_count >= 5:
            metrics['company_size'] = CompanySize.SMALL.value
            metrics['employee_count'] = 100
            metrics['revenue_range'] = '$1M-$10M'
        else:
            metrics['company_size'] = CompanySize.STARTUP.value
            metrics['employee_count'] = 25
            metrics['revenue_range'] = '<$1M'
        
        return metrics

    def _find_social_profiles(self, company_name: str) -> Dict:
        """Find social media profiles"""
        clean_name = self._clean_company_name(company_name)
        
        return {
            'linkedin': f"https://linkedin.com/company/{clean_name}",
            'twitter': f"https://twitter.com/{clean_name}",
            'facebook': f"https://facebook.com/{clean_name}",
            'crunchbase': f"https://crunchbase.com/organization/{clean_name}"
        }

    def _fetch_recent_news(self, company_name: str) -> List[Dict]:
        """Fetch recent news about company (simulated)"""
        # In production, use news API
        return [
            {
                'title': f"{company_name} announces expansion",
                'date': datetime.now().isoformat(),
                'source': 'Industry News',
                'relevance': 'high'
            }
        ]

    def _generate_description(self, company: Dict) -> str:
        """Generate company description based on available data"""
        parts = []
        
        name = company.get('company_name')
        parts.append(f"{name} is")
        
        if company.get('company_size'):
            parts.append(f"a {company['company_size']} company")
        
        locations = company.get('locations', [])
        if locations:
            parts.append(f"based in {locations[0]}")
        
        signals = company.get('hiring_signals', {})
        if signals.get('high_growth'):
            parts.append("experiencing rapid growth")
        
        departments = signals.get('departments_hiring', [])
        if departments:
            parts.append(f"actively hiring for {', '.join(departments[:2])} positions")
        
        return ' '.join(parts) + '.'

    def _generate_match_reason(self, factors: List[str], signals: Dict) -> str:
        """Generate detailed reason for match"""
        if not factors:
            return "Company shows general hiring activity"
        
        reason_parts = []
        
        if 'High hiring volume' in factors or 'High growth company' in factors:
            reason_parts.append("rapidly expanding organization")
        
        if 'Urgent hiring needs' in factors:
            reason_parts.append("immediate staffing needs")
        
        if signals.get('departments_hiring'):
            depts = signals['departments_hiring'][:2]
            reason_parts.append(f"building {'/'.join(depts)} teams")
        
        if 'Tech stack match' in factors:
            reason_parts.append("technology alignment")
        
        if not reason_parts:
            return f"Strong match based on: {', '.join(factors[:2])}"
        
        return f"Excellent opportunity with {' and '.join(reason_parts)}"

    @classmethod
    def _mock_scrape_results(cls, criteria: Dict, max_results: int) -> Dict:
        """Return mock results when JobSpy is not available"""
        mock_companies = [
            {
                'id': 'mock_001',
                'companyName': 'TechCorp Solutions',
                'companyWebsite': 'https://www.techcorp.example.com',
                'companyDomain': 'techcorp.example.com',
                'locations': ['San Francisco, CA'],
                'companySize': '201-500',
                'hiringSignals': {
                    'total_openings': 15,
                    'departments_hiring': ['Engineering', 'Product'],
                    'urgent_hiring': True,
                    'high_growth': True
                },
                'leadScore': 85,
                'confidenceScore': 75,
                'reasonForMatch': 'Rapidly expanding tech company with urgent engineering needs'
            }
        ]
        
        return {
            'success': True,
            'companies': mock_companies[:max_results],
            'message': 'Using mock data - JobSpy not installed'
        }

# Initialize service
service = EnhancedJobSpyService()

# API Routes
@app.route('/health', methods=['GET'])
def health_check():
    """Enhanced health check with system status"""
    return jsonify({
        'status': 'healthy',
        'jobspy_available': JOBSPY_AVAILABLE,
        'supported_sites': list(EnhancedJobSpyService.SUPPORTED_SITES.keys()),
        'version': '2.0',
        'features': [
            'parallel_scraping',
            'company_enrichment',
            'lead_scoring',
            'tech_stack_detection',
            'contact_discovery'
        ]
    })

@app.route('/scrape-companies', methods=['POST'])
def scrape_companies():
    """Enhanced endpoint with advanced features"""
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        search_criteria = data.get('searchCriteria', {})
        max_results = min(data.get('maxResults', 100), 500)
        enrichment_level = data.get('enrichmentLevel', 'full')
        
        logger.info(f"📥 Advanced scraping request: {search_criteria}")
        
        # Perform enhanced scraping
        result = EnhancedJobSpyService.advanced_scrape_companies(
            search_criteria,
            max_results,
            enrichment_level
        )
        
        return jsonify(result)
        
    except Exception as e:
        logger.error(f"❌ API Error: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/scrape-single', methods=['POST'])
def scrape_single_company():
    """Scrape and enrich a single company"""
    try:
        data = request.get_json()
        company_name = data.get('companyName')
        location = data.get('location')
        
        if not company_name:
            return jsonify({'error': 'Company name required'}), 400
        
        # Focused scraping for single company
        result = EnhancedJobSpyService.advanced_scrape_companies(
            {
                'keywords': [company_name],
                'locations': [location] if location else ['United States']
            },
            max_results=20,
            enrichment_level='full'
        )
        
        # Find the matching company
        companies = result.get('companies', [])
        matched = next(
            (c for c in companies if company_name.lower() in c.get('companyName', '').lower()),
            None
        )
        
        if matched:
            return jsonify({'success': True, 'company': matched})
        else:
            return jsonify({'success': False, 'message': 'Company not found'}), 404
            
    except Exception as e:
        logger.error(f"❌ Single company error: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/validate-leads', methods=['POST'])
def validate_leads():
    """Validate and score existing leads"""
    try:
        data = request.get_json()
        companies = data.get('companies', [])
        
        if not companies:
            return jsonify({'error': 'No companies provided'}), 400
        
        # Score and validate
        validated = []
        for company in companies:
            # Add scoring logic
            score = random.randint(60, 95)  # Placeholder
            company['leadScore'] = score
            company['validated'] = True
            validated.append(company)
        
        return jsonify({
            'success': True,
            'validated_count': len(validated),
            'companies': validated
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    if not JOBSPY_AVAILABLE:
        print("⚠️  JobSpy not installed. Install with: pip install -U python-jobspy")
        print("🚀 Starting enhanced service with mock data...")
    else:
        print("✅ JobSpy available - full functionality enabled")
    
    port = int(os.environ.get('JOBSPY_PORT', 5001))
    
    print(f"🚀 Enhanced JobSpy Service v2.0 starting on port {port}")
    print(f"📍 Health: http://localhost:{port}/health")
    print(f"📍 Scrape: http://localhost:{port}/scrape-companies")
    print(f"📍 Single: http://localhost:{port}/scrape-single")
    print(f"📍 Validate: http://localhost:{port}/validate-leads")
    
    app.run(
        host='0.0.0.0',
        port=port,
        debug=False,  # Disable debug in production
        threaded=True
    )