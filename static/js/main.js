async function uploadFiles() {
    const fileInput = document.getElementById('fileInput');
    const files = fileInput.files;
    
    if (files.length === 0) {
        alert('Please select images first');
        return;
    }
    
    const formData = new FormData();
    for (let file of files) {
        formData.append('files[]', file);
    }
    
    try {
        console.log('Uploading files...');
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        console.log('Response status:', response.status);
        const contentType = response.headers.get('content-type');
        console.log('Content type:', contentType);
        
        if (!response.ok) {
            throw new Error(`Upload failed: ${response.status}`);
        }
        
        if (!contentType || !contentType.includes('application/json')) {
            const text = await response.text();
            console.error('Non-JSON response:', text);
            throw new Error('Server returned non-JSON response');
        }
        
        const data = await response.json();
        console.log('Upload response:', data);
        
        if (data.tasks && data.tasks.length > 0) {
            monitorTasks(data.tasks);
        } else {
            alert('No tasks were created');
        }
    } catch (error) {
        console.error('Upload error:', error);
        alert('Upload failed: ' + error.message);
    }
}

function monitorTasks(tasks) {
    const container = document.getElementById('progressContainer');
    container.innerHTML = '';
    
    tasks.forEach(task => {
        const taskDiv = document.createElement('div');
        taskDiv.className = 'task-item';
        taskDiv.id = `task-${task.task_id}`;
        taskDiv.innerHTML = `
            <span>${task.filename}</span>
            <div class="progress-bar">
                <div class="progress-fill" style="width: 0%"></div>
            </div>
            <span class="status">Processing...</span>
        `;
        container.appendChild(taskDiv);
        
        checkTaskStatus(task.task_id, task.filename);
    });
}

async function checkTaskStatus(taskId, filename) {
    const maxAttempts = 60;
    let attempts = 0;
    
    const interval = setInterval(async () => {
        attempts++;
        
        if (attempts > maxAttempts) {
            clearInterval(interval);
            const taskDiv = document.getElementById(`task-${taskId}`);
            if (taskDiv) {
                const statusSpan = taskDiv.querySelector('.status');
                statusSpan.textContent = '⚠ Timeout';
                statusSpan.className = 'status error';
            }
            return;
        }
        
        try {
            const response = await fetch(`/status/${taskId}`);
            
            if (!response.ok) {
                throw new Error(`Status check failed: ${response.status}`);
            }
            
            const data = await response.json();
            console.log(`Task ${taskId} state:`, data.state);
            
            const taskDiv = document.getElementById(`task-${taskId}`);
            if (!taskDiv) return;
            
            const progressFill = taskDiv.querySelector('.progress-fill');
            const statusSpan = taskDiv.querySelector('.status');
            
            if (data.state === 'SUCCESS') {
                progressFill.style.width = '100%';
                statusSpan.textContent = '✓ Complete';
                statusSpan.className = 'status success';
                
                const downloadLink = document.createElement('a');
                downloadLink.href = `/download/processed_${filename}`;
                downloadLink.textContent = ' Download';
                downloadLink.className = 'download-btn';
                taskDiv.appendChild(downloadLink);
                
                clearInterval(interval);
            } else if (data.state === 'FAILURE' || data.state === 'ERROR') {
                progressFill.style.width = '100%';
                progressFill.style.background = '#dc3545';
                statusSpan.textContent = '✗ Failed: ' + (data.error || 'Unknown error');
                statusSpan.className = 'status error';
                clearInterval(interval);
            } else if (data.state === 'PROGRESS') {
                progressFill.style.width = '50%';
                statusSpan.textContent = 'Processing...';
            } else {
                progressFill.style.width = '25%';
            }
        } catch (error) {
            console.error('Status check error:', error);
        }
    }, 1000);
}