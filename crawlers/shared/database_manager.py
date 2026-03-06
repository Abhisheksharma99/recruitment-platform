#!/usr/bin/env python3
"""
Database Manager for Lead Persistence
Handles all database operations for leads, hiring posts, and company data
"""

import os
import json
import uuid
from datetime import datetime
from typing import Dict, List, Optional, Any
import psycopg2
from psycopg2.extras import RealDictCursor
import logging

logger = logging.getLogger(__name__)

class DatabaseManager:
    """Manages database operations for the lead generation system"""

    def __init__(self, connection_string: str = None, tenant_id: str = None):
        self.connection_string = connection_string or os.getenv('DATABASE_URL')
        if not self.connection_string:
            raise ValueError("DATABASE_URL environment variable is required")
        self.tenant_id = tenant_id or os.getenv('TENANT_ID', '')

    def get_connection(self):
        """Get database connection"""
        return psycopg2.connect(self.connection_string)

    def save_hiring_post(self, post_data: Dict) -> str:
        """Save a hiring post to the database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cursor:
                    # Generate unique ID
                    post_id = f"hiring_post_{uuid.uuid4().hex[:12]}"

                    # Prepare data
                    hiring_keywords = post_data.get('hiring_keywords', [])
                    if isinstance(hiring_keywords, str):
                        hiring_keywords = [hiring_keywords]

                    tech_stack = post_data.get('tech_stack', [])
                    if isinstance(tech_stack, str):
                        tech_stack = [tech_stack]

                    # Insert hiring post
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
                        post_data.get('source', 'unknown'),
                        post_data.get('post_id', ''),
                        post_data.get('post_url', ''),
                        post_data.get('title', ''),
                        post_data.get('description', '')[:2000],  # Limit length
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

                    logger.info(f"✅ Saved hiring post {post_id} from {post_data.get('company', 'Unknown')}")
                    return post_id

        except Exception as e:
            logger.error(f"❌ Error saving hiring post: {str(e)}")
            return None

    def save_company_lead(self, company_data: Dict) -> str:
        """Save or update a company lead"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cursor:
                    # Generate unique ID based on company name
                    company_name = company_data.get('company', 'Unknown Company')
                    lead_id = f"company_lead_{abs(hash(company_name.lower()))}"

                    # Check if company already exists
                    cursor.execute("""
                        SELECT id, hiring_signals FROM company_leads
                        WHERE company_name ILIKE %s AND tenant_id = %s
                    """, (company_name, self.tenant_id))

                    existing = cursor.fetchone()

                    if existing:
                        # Update existing company
                        cursor.execute("""
                            UPDATE company_leads SET
                                tech_stack = %s,
                                contacts = %s,
                                hiring_signals = %s,
                                lead_score = %s,
                                confidence_score = %s,
                                updated_at = CURRENT_TIMESTAMP
                            WHERE id = %s
                        """, (
                            json.dumps(company_data.get('tech_stack', [])),
                            json.dumps(company_data.get('contacts', [])),
                            json.dumps(company_data.get('hiring_signals', {})),
                            company_data.get('lead_score', 0.0),
                            company_data.get('confidence_score', 0.0),
                            existing[0]
                        ))
                        lead_id = existing[0]
                        logger.info(f"🔄 Updated company lead {company_name}")
                    else:
                        # Insert new company
                        cursor.execute("""
                            INSERT INTO company_leads (
                                id, tenant_id, company_name, company_domain,
                                company_website, location, tech_stack, contacts,
                                hiring_signals, lead_score, confidence_score
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        """, (
                            lead_id,
                            self.tenant_id,
                            company_name,
                            company_data.get('company_domain', ''),
                            company_data.get('company_website', ''),
                            company_data.get('location', ''),
                            json.dumps(company_data.get('tech_stack', [])),
                            json.dumps(company_data.get('contacts', [])),
                            json.dumps(company_data.get('hiring_signals', {})),
                            company_data.get('lead_score', 0.0),
                            company_data.get('confidence_score', 0.0)
                        ))
                        logger.info(f"✅ Created new company lead {company_name}")

                    return lead_id

        except Exception as e:
            logger.error(f"❌ Error saving company lead: {str(e)}")
            return None

    def save_lead_to_main_table(self, lead_data: Dict) -> str:
        """Save lead to the main leads table for backwards compatibility"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cursor:
                    # Generate unique ID
                    lead_id = f"lead_{uuid.uuid4().hex[:12]}"

                    # Prepare data
                    company_name = lead_data.get('company', 'Unknown Company')
                    description = lead_data.get('description', '')
                    location = lead_data.get('location', '')
                    platform = lead_data.get('source', 'web_scraping')

                    # Calculate lead score based on available data
                    lead_score = self._calculate_lead_score(lead_data)

                    # Insert into main leads table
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
                        description[:500],  # Limit description length
                        location,
                        platform,
                        1,  # Default post count
                        self._determine_urgency(lead_data),
                        json.dumps([platform]),
                        json.dumps(lead_data.get('hiring_keywords', [])),
                        lead_data.get('engagement_score', 0),
                        lead_score,
                        'active',
                        datetime.now()
                    ))

                    logger.info(f"✅ Saved lead {lead_id} for {company_name}")
                    return lead_id

        except Exception as e:
            logger.error(f"❌ Error saving lead to main table: {str(e)}")
            return None

    def _calculate_lead_score(self, lead_data: Dict) -> float:
        """Calculate lead score based on available data"""
        score = 0.0

        # Base score for having a company
        if lead_data.get('company'):
            score += 0.3

        # Score for hiring keywords
        keywords = lead_data.get('hiring_keywords', [])
        if keywords:
            score += min(len(keywords) * 0.1, 0.3)

        # Score for engagement metrics
        engagement = lead_data.get('engagement_metrics', {})
        if engagement:
            score += 0.2

        # Score for confidence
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

    def get_recent_leads(self, limit: int = 50) -> List[Dict]:
        """Get recent leads from database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute("""
                        SELECT l.*, hp.platform as post_platform,
                               hp.engagement_metrics, hp.hiring_keywords
                        FROM leads l
                        LEFT JOIN lead_hiring_posts lhp ON l.id = lhp.lead_id
                        LEFT JOIN hiring_posts hp ON lhp.hiring_post_id = hp.id
                        WHERE l.tenant_id = %s
                        ORDER BY l.created_at DESC
                        LIMIT %s
                    """, (self.tenant_id, limit))

                    return [dict(row) for row in cursor.fetchall()]

        except Exception as e:
            logger.error(f"❌ Error fetching recent leads: {str(e)}")
            return []

    def get_leads_by_source(self, source: str, limit: int = 50) -> List[Dict]:
        """Get leads filtered by source platform"""
        try:
            with self.get_connection() as conn:
                with conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute("""
                        SELECT * FROM leads
                        WHERE tenant_id = %s AND platform = %s
                        ORDER BY created_at DESC
                        LIMIT %s
                    """, (self.tenant_id, source, limit))

                    return [dict(row) for row in cursor.fetchall()]

        except Exception as e:
            logger.error(f"❌ Error fetching leads by source: {str(e)}")
            return []