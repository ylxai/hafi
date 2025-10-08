#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('📊 Generating fresh ESLint report...');

try {
  // Generate ESLint report
  const output = execSync('npx eslint . --ext .ts,.tsx,.js,.jsx --format=compact --no-error-on-unmatched-pattern', {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    cwd: process.cwd()
  });
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportFile = `eslint-report-${timestamp}.txt`;
  
  fs.writeFileSync(reportFile, output);
  
  console.log(`✅ ESLint report saved to: ${reportFile}`);
  console.log(`📝 Report size: ${Buffer.byteLength(output, 'utf8')} bytes`);
  
  // Count issues by type
  const lines = output.split('\n').filter(line => line.trim());
  const errorCounts = {};
  
  lines.forEach(line => {
    const match = line.match(/(\S+)\s+\((.+?)\)$/);
    if (match) {
      const ruleType = match[2];
      errorCounts[ruleType] = (errorCounts[ruleType] || 0) + 1;
    }
  });
  
  console.log('\n📊 Error Summary:');
  console.log(`Total lines: ${lines.length}`);
  
  Object.entries(errorCounts)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 10)
    .forEach(([rule, count]) => {
      console.log(`  ${rule}: ${count}`);
    });
  
} catch (error) {
  if (error.stdout) {
    // ESLint found issues (exit code 1), but still output them
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportFile = `eslint-report-${timestamp}.txt`;
    
    fs.writeFileSync(reportFile, error.stdout);
    
    console.log(`✅ ESLint report saved to: ${reportFile}`);
    console.log(`📝 Report size: ${Buffer.byteLength(error.stdout, 'utf8')} bytes`);
    
    // Count issues
    const lines = error.stdout.split('\n').filter(line => line.trim());
    console.log(`📊 Total issues: ${lines.length}`);
  } else {
    console.error('❌ Error generating ESLint report:', error.message);
  }
}