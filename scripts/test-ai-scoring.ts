#!/usr/bin/env npx tsx

/**
 * Test script for AI Lead Scoring functionality
 */

async function testAIScoring() {
  console.log('🧪 Testing AI Lead Scoring...');

  try {
    // Sample test data
    const testData = {
      leadIds: ['test-lead-1'], // We'll use mock data
      analysisType: 'quick',
      criteria: {
        industryMatch: 20,
        companySizePreference: 15,
        locationPreference: 10,
        technicalFitWeight: 20,
        budgetWeight: 15,
        urgencyWeight: 10,
        platformPreference: 5,
        engagementWeight: 5,
        confidenceWeight: 5,
        hiringSignalsWeight: 10
      }
    };

    console.log('📊 Test payload:', JSON.stringify(testData, null, 2));

    const response = await fetch('http://localhost:3005/api/leads/ai-scoring', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': 'session=test-session' // Mock session
      },
      body: JSON.stringify(testData)
    });

    console.log('📡 Response status:', response.status);
    console.log('📡 Response headers:', Object.fromEntries(response.headers.entries()));

    const result = await response.text();
    console.log('📡 Response body:', result);

    if (response.ok) {
      const parsedResult = JSON.parse(result);
      console.log('✅ AI Scoring API test successful!');
      console.log('📊 Results summary:', {
        success: parsedResult.success,
        resultsCount: parsedResult.results?.length || 0,
        tokensUsed: parsedResult.tokensUsed || 0
      });
    } else {
      console.log('❌ AI Scoring API test failed');
      console.log('Error details:', result);
    }

  } catch (error) {
    console.error('💥 Test error:', error);
  }
}

testAIScoring();