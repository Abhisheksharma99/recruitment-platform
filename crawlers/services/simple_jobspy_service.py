#!/usr/bin/env python3
"""
Simple JobSpy Service - Returns actual job data
Simplified version that works and returns real jobs
"""

import logging
from flask import Flask, request, jsonify
from jobspy import scrape_jobs

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'service': 'simple_jobspy',
        'status': 'healthy',
        'version': '1.0',
        'supported_sites': ['linkedin', 'indeed', 'glassdoor', 'zip_recruiter']
    })

@app.route('/search-jobs', methods=['POST'])
def search_jobs():
    try:
        data = request.get_json()
        search_term = data.get('search_term', '')
        location = data.get('location', '')
        site_name = data.get('site_name', ['linkedin', 'indeed'])
        results_wanted = data.get('results_wanted', 20)

        if not search_term:
            return jsonify({'error': 'search_term is required'}), 400

        logger.info(f"🔍 Searching for '{search_term}' in '{location}' on {site_name}")

        # Scrape jobs using JobSpy
        jobs_df = scrape_jobs(
            search_term=search_term,
            location=location,
            site_name=site_name,
            results_wanted=results_wanted,
            hours_old=72,  # Jobs posted in last 72 hours
            country_indeed='US'
        )

        if jobs_df is None or jobs_df.empty:
            logger.warning(f"No jobs found for '{search_term}' in '{location}'")
            return jsonify({
                'success': True,
                'jobs': [],
                'total_found': 0,
                'search_term': search_term,
                'location': location,
                'sites_searched': site_name
            })

        # Convert DataFrame to list of dictionaries
        jobs_list = []
        for _, job in jobs_df.iterrows():
            job_dict = {
                'title': str(job.get('title', '')),
                'company': str(job.get('company', '')),
                'location': str(job.get('location', '')),
                'job_url': str(job.get('job_url', '')),
                'company_url': str(job.get('company_url', '')),
                'description': str(job.get('description', ''))[:1000] if job.get('description') else '',
                'date_posted': str(job.get('date_posted', '')),
                'job_type': str(job.get('job_type', '')),
                'salary_min': float(job.get('min_amount')) if job.get('min_amount') and str(job.get('min_amount')).replace('.','').isdigit() else None,
                'salary_max': float(job.get('max_amount')) if job.get('max_amount') and str(job.get('max_amount')).replace('.','').isdigit() else None,
                'site': str(job.get('site', '')),
                'job_level': str(job.get('job_level', '')),
                'emails': str(job.get('emails', '')) if job.get('emails') else ''
            }
            jobs_list.append(job_dict)

        logger.info(f"✅ Found {len(jobs_list)} jobs for '{search_term}'")

        return jsonify({
            'success': True,
            'jobs': jobs_list,
            'total_found': len(jobs_list),
            'search_term': search_term,
            'location': location,
            'sites_searched': site_name,
            'message': f'Found {len(jobs_list)} real jobs'
        })

    except Exception as e:
        logger.error(f"❌ Error searching jobs: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/get-companies', methods=['POST'])
def get_companies():
    """Extract unique companies from job search"""
    try:
        data = request.get_json()
        search_term = data.get('search_term', 'software engineer')
        location = data.get('location', '')

        # Get jobs first
        jobs_df = scrape_jobs(
            search_term=search_term,
            location=location,
            site_name=['linkedin', 'indeed'],
            results_wanted=50
        )

        if jobs_df is None or jobs_df.empty:
            return jsonify({
                'success': True,
                'companies': [],
                'total_companies': 0
            })

        # Extract unique companies
        companies = []
        seen_companies = set()

        for _, job in jobs_df.iterrows():
            company_name = str(job.get('company', '')).strip()
            if company_name and company_name.lower() not in seen_companies:
                seen_companies.add(company_name.lower())
                companies.append({
                    'name': company_name,
                    'website': str(job.get('company_url', '')),
                    'location': str(job.get('location', '')),
                    'job_count': 1  # Can be aggregated later
                })

        logger.info(f"✅ Found {len(companies)} unique companies")

        return jsonify({
            'success': True,
            'companies': companies[:20],  # Limit to top 20
            'total_companies': len(companies),
            'search_term': search_term,
            'location': location
        })

    except Exception as e:
        logger.error(f"❌ Error getting companies: {str(e)}")
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    import os
    port = int(os.environ.get('SIMPLE_JOBSPY_PORT', 5003))

    logger.info("🚀 Simple JobSpy Service starting...")
    logger.info(f"📍 Health: http://localhost:{port}/health")
    logger.info(f"📍 Search Jobs: http://localhost:{port}/search-jobs")
    logger.info(f"📍 Get Companies: http://localhost:{port}/get-companies")
    logger.info("✅ Returns real job data without complex processing")

    app.run(host='0.0.0.0', port=port, debug=os.environ.get('FLASK_DEBUG', 'false').lower() == 'true')