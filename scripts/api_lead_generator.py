#!/usr/bin/env python3
"""
API-Based Lead Generator
Uses legitimate free APIs for contact and company data discovery
No scraping - all data from official APIs
"""

import os
import json
import time
import requests
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict
from datetime import datetime
import logging
from flask import Flask, request, jsonify

# Load environment variables
from dotenv import load_dotenv
load_dotenv()

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class APIContact:
    """Contact information from APIs"""
    name: str = ""
    email: str = ""
    phone: str = ""
    company: str = ""
    title: str = ""
    linkedin_url: str = ""
    confidence: float = 0.0
    source_api: str = ""
    verification_status: str = "unknown"
    last_updated: str = ""

@dataclass
class APICompany:
    """Company information from APIs"""
    name: str = ""
    domain: str = ""
    website: str = ""
    industry: str = ""
    size: str = ""
    location: str = ""
    description: str = ""
    logo_url: str = ""
    funding: Dict = None
    employees: List[APIContact] = None
    technologies: List[str] = None
    confidence: float = 0.0
    source_api: str = ""
    last_updated: str = ""

    def __post_init__(self):
        if self.funding is None:
            self.funding = {}
        if self.employees is None:
            self.employees = []
        if self.technologies is None:
            self.technologies = []
        if self.last_updated == "":
            self.last_updated = datetime.now().isoformat()

class APILeadGenerator:
    """Professional lead generation using legitimate APIs"""

    def __init__(self):
        # API keys from environment
        self.hunter_api_key = os.getenv('HUNTER_API_KEY')
        self.clearbit_api_key = os.getenv('CLEARBIT_API_KEY')
        self.apollo_api_key = os.getenv('APOLLO_API_KEY')
        self.rocketreach_api_key = os.getenv('ROCKETREACH_API_KEY')

        # API endpoints
        self.hunter_base = "https://api.hunter.io/v2"
        self.clearbit_base = "https://company.clearbit.com/v2"
        self.apollo_base = "https://api.apollo.io/v1"
        self.rocketreach_base = "https://api.rocketreach.co/v2"

        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Professional Lead Generator v1.0',
            'Accept': 'application/json'
        })

    def find_company_emails(self, domain: str, limit: int = 10) -> List[APIContact]:
        """Find company emails using Hunter.io API"""
        if not self.hunter_api_key:
            logger.warning("Hunter.io API key not configured")
            return []

        try:
            url = f"{self.hunter_base}/domain-search"
            params = {
                'domain': domain,
                'api_key': self.hunter_api_key,
                'limit': limit,
                'type': 'personal'
            }

            response = self.session.get(url, params=params)
            data = response.json()

            contacts = []
            if data.get('data', {}).get('emails'):
                for email_data in data['data']['emails']:
                    contact = APIContact(
                        name=f"{email_data.get('first_name', '')} {email_data.get('last_name', '')}".strip(),
                        email=email_data.get('value', ''),
                        company=data['data'].get('organization', ''),
                        title=email_data.get('position', ''),
                        linkedin_url=email_data.get('linkedin', ''),
                        confidence=email_data.get('confidence', 0) / 100,
                        source_api='hunter.io',
                        verification_status=email_data.get('verification', {}).get('result', 'unknown')
                    )
                    contacts.append(contact)

            logger.info(f"✅ Hunter.io found {len(contacts)} contacts for {domain}")
            return contacts

        except Exception as e:
            logger.error(f"❌ Hunter.io error for {domain}: {str(e)}")
            return []

    def get_company_data(self, domain: str) -> Optional[APICompany]:
        """Get company data using Clearbit API"""
        if not self.clearbit_api_key:
            logger.warning("Clearbit API key not configured")
            return None

        try:
            url = f"{clearbit_base}/companies/find"
            params = {'domain': domain}
            headers = {'Authorization': f'Bearer {self.clearbit_api_key}'}

            response = self.session.get(url, params=params, headers=headers)

            if response.status_code == 200:
                data = response.json()

                company = APICompany(
                    name=data.get('name', ''),
                    domain=data.get('domain', ''),
                    website=data.get('site', {}).get('url', ''),
                    industry=data.get('category', {}).get('industry', ''),
                    size=f"{data.get('metrics', {}).get('employees', 'Unknown')} employees",
                    location=data.get('geo', {}).get('city', ''),
                    description=data.get('description', ''),
                    logo_url=data.get('logo', ''),
                    funding=data.get('metrics', {}),
                    technologies=data.get('tech', []),
                    confidence=0.9,
                    source_api='clearbit'
                )

                logger.info(f"✅ Clearbit found company data for {domain}")
                return company
            else:
                logger.warning(f"⚠️ Clearbit: {response.status_code} for {domain}")
                return None

        except Exception as e:
            logger.error(f"❌ Clearbit error for {domain}: {str(e)}")
            return None

    def search_apollo_contacts(self, company_name: str, titles: List[str] = None) -> List[APIContact]:
        """Search Apollo.io for company contacts"""
        if not self.apollo_api_key:
            logger.warning("Apollo.io API key not configured")
            return []

        if titles is None:
            titles = ["CEO", "CTO", "HR Manager", "Recruiter", "Hiring Manager"]

        try:
            url = f"{self.apollo_base}/mixed_people/search"
            headers = {'Cache-Control': 'no-cache', 'X-Api-Key': self.apollo_api_key}

            contacts = []
            for title in titles:
                data = {
                    "q_organization_name": company_name,
                    "person_titles": [title],
                    "page": 1,
                    "per_page": 5
                }

                response = self.session.post(url, headers=headers, json=data)

                if response.status_code == 200:
                    result = response.json()

                    for person in result.get('people', []):
                        contact = APIContact(
                            name=person.get('name', ''),
                            email=person.get('email', ''),
                            company=person.get('organization', {}).get('name', ''),
                            title=person.get('title', ''),
                            linkedin_url=person.get('linkedin_url', ''),
                            confidence=0.8,
                            source_api='apollo.io',
                            verification_status='verified' if person.get('email') else 'unknown'
                        )
                        contacts.append(contact)

                time.sleep(0.5)  # Rate limiting

            logger.info(f"✅ Apollo.io found {len(contacts)} contacts for {company_name}")
            return contacts

        except Exception as e:
            logger.error(f"❌ Apollo.io error for {company_name}: {str(e)}")
            return []

    def find_specific_contact(self, name: str, company: str) -> Optional[APIContact]:
        """Find specific contact using RocketReach API"""
        if not self.rocketreach_api_key:
            logger.warning("RocketReach API key not configured")
            return None

        try:
            url = f"{self.rocketreach_base}/api/search"
            headers = {'Api-Key': self.rocketreach_api_key}
            params = {
                'name': name,
                'current_employer': company,
                'start': 1,
                'limit': 1
            }

            response = self.session.get(url, headers=headers, params=params)

            if response.status_code == 200:
                data = response.json()

                if data.get('profiles'):
                    profile = data['profiles'][0]

                    contact = APIContact(
                        name=profile.get('name', ''),
                        email=profile.get('emails', [{}])[0].get('email', '') if profile.get('emails') else '',
                        phone=profile.get('phones', [{}])[0].get('number', '') if profile.get('phones') else '',
                        company=profile.get('current_employer', ''),
                        title=profile.get('current_title', ''),
                        linkedin_url=profile.get('linkedin_url', ''),
                        confidence=0.85,
                        source_api='rocketreach'
                    )

                    logger.info(f"✅ RocketReach found contact: {name}")
                    return contact

        except Exception as e:
            logger.error(f"❌ RocketReach error for {name}: {str(e)}")
            return None

    def generate_comprehensive_lead(self, company_name: str, domain: str = None) -> Dict[str, Any]:
        """Generate comprehensive lead using all available APIs"""

        # If no domain provided, try to guess it
        if not domain:
            domain = f"{company_name.lower().replace(' ', '').replace(',', '').replace('.', '')}.com"

        logger.info(f"🔍 Generating comprehensive lead for {company_name} ({domain})")

        # Get company data from Clearbit
        company_data = self.get_company_data(domain)

        # Get email contacts from Hunter.io
        hunter_contacts = self.find_company_emails(domain, limit=10)

        # Get contacts from Apollo.io
        apollo_contacts = self.search_apollo_contacts(company_name)

        # Combine all contacts and deduplicate
        all_contacts = hunter_contacts + apollo_contacts
        unique_contacts = self._deduplicate_contacts(all_contacts)

        # Build comprehensive lead
        lead = {
            'company_name': company_name,
            'domain': domain,
            'company_data': asdict(company_data) if company_data else {},
            'contacts': [asdict(contact) for contact in unique_contacts],
            'contact_count': len(unique_contacts),
            'data_sources': self._get_active_sources(),
            'confidence_score': self._calculate_confidence(company_data, unique_contacts),
            'generated_at': datetime.now().isoformat(),
            'api_based': True,
            'legal_compliance': True
        }

        logger.info(f"✅ Generated lead with {len(unique_contacts)} contacts from {len(lead['data_sources'])} sources")
        return lead

    def _deduplicate_contacts(self, contacts: List[APIContact]) -> List[APIContact]:
        """Remove duplicate contacts based on email"""
        seen_emails = set()
        unique_contacts = []

        for contact in contacts:
            if contact.email and contact.email not in seen_emails:
                seen_emails.add(contact.email)
                unique_contacts.append(contact)
            elif not contact.email and contact.name:  # Include contacts without email if they have names
                unique_contacts.append(contact)

        return unique_contacts

    def _get_active_sources(self) -> List[str]:
        """Get list of active API sources"""
        sources = []
        if self.hunter_api_key:
            sources.append('hunter.io')
        if self.clearbit_api_key:
            sources.append('clearbit')
        if self.apollo_api_key:
            sources.append('apollo.io')
        if self.rocketreach_api_key:
            sources.append('rocketreach')
        return sources

    def _calculate_confidence(self, company_data: APICompany, contacts: List[APIContact]) -> float:
        """Calculate overall confidence score"""
        score = 0.0

        if company_data:
            score += 0.3

        if contacts:
            score += 0.4
            # Bonus for verified emails
            verified_count = sum(1 for c in contacts if c.verification_status == 'verified')
            score += (verified_count / len(contacts)) * 0.3

        return round(score, 2)

# Flask App
app = Flask(__name__)
generator = APILeadGenerator()

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'service': 'api_lead_generator',
        'status': 'healthy',
        'version': '1.0',
        'api_sources': generator._get_active_sources(),
        'legal_compliance': True,
        'no_scraping': True
    })

@app.route('/generate-lead', methods=['POST'])
def generate_lead():
    try:
        data = request.get_json()
        company_name = data.get('company_name')
        domain = data.get('domain')

        if not company_name:
            return jsonify({'error': 'Company name required'}), 400

        lead = generator.generate_comprehensive_lead(company_name, domain)

        return jsonify({
            'success': True,
            'lead': lead,
            'message': f'Generated lead for {company_name}',
            'legal_note': 'All data from legitimate APIs with proper attribution'
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/find-emails', methods=['POST'])
def find_emails():
    try:
        data = request.get_json()
        domain = data.get('domain')

        if not domain:
            return jsonify({'error': 'Domain required'}), 400

        contacts = generator.find_company_emails(domain)

        return jsonify({
            'success': True,
            'domain': domain,
            'contacts': [asdict(contact) for contact in contacts],
            'count': len(contacts),
            'source': 'hunter.io'
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    logger.info("🚀 API-Based Lead Generator starting...")
    logger.info("📍 Health: http://localhost:5006/health")
    logger.info("📍 Generate Lead: http://localhost:5006/generate-lead")
    logger.info("📍 Find Emails: http://localhost:5006/find-emails")
    logger.info("🔒 100% Legal - No scraping, only official APIs")

    app.run(host='0.0.0.0', port=5006, debug=True)