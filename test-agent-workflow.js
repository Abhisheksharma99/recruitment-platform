const { UIActionExecutor } = require('./lib/agents/actions/ui-action-executor');
const { SearchAndNavigateTool } = require('./lib/agents/tools/ui-action-tools');

// Test the UI Action system
async function testAgentWorkflow() {
  console.log('🧪 Testing AG-UI Agent Workflow...');
  
  try {
    // Test 1: UIActionExecutor
    console.log('\n📝 Test 1: UIActionExecutor');
    const executor = new UIActionExecutor('tenant_1755800890439');
    
    const searchResult = await executor.executeSearchAndNavigate('React developers');
    console.log('✅ Search Result:', {
      success: searchResult.success,
      candidatesFound: searchResult.data?.totalCount || 0,
      hasActions: searchResult.actions?.length > 0
    });
    
    // Test 2: SearchAndNavigateTool
    console.log('\n📝 Test 2: SearchAndNavigateTool');
    const searchTool = new SearchAndNavigateTool('tenant_1755800890439');
    
    const toolResult = await searchTool._call(JSON.stringify({
      query: 'React developers',
      filters: {}
    }));
    
    const parsedResult = JSON.parse(toolResult);
    console.log('✅ Tool Result:', {
      success: parsedResult.success,
      message: parsedResult.message,
      hasActions: parsedResult.actions?.length > 0,
      candidatesFound: parsedResult.metadata?.totalResults || 0
    });
    
    console.log('\n🎉 All tests completed!');
    
    // Verify UI Action format
    if (parsedResult.actions && parsedResult.actions.length > 0) {
      console.log('\n📊 UI Action Details:', JSON.stringify(parsedResult.actions[0], null, 2));
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testAgentWorkflow().then(() => {
  console.log('\n✅ Test suite completed');
  process.exit(0);
}).catch(error => {
  console.error('❌ Test suite failed:', error);
  process.exit(1);
});