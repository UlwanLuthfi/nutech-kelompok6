pipeline {
    agent any

    tools {
        nodejs 'Node20'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
            post {
                failure {
                    echo 'GAGAL pada stage Checkout'
                }
            }
        }

        stage('Build') {
            steps {
                dir('app') {
                    sh 'npm ci'
                    sh 'npm run build'
                }
            }
            post {
                failure {
                    echo 'GAGAL pada stage Build (npm ci / node --check)'
                }
            }
        }

        stage('Unit Test') {
            steps {
                dir('app') {
                    sh 'npm test'
                }
            }
            post {
                failure {
                    echo 'GAGAL pada stage Unit Test atau coverage < 70%'
                }
            }
        }

        stage('Archive Artifact') {
            steps {
                archiveArtifacts(
                    artifacts: 'app/package.json,app/package-lock.json,app/src/**,app/public/**,app/coverage/**',
                    fingerprint: true,
                    allowEmptyArchive: false
                )
            }
            post {
                failure {
                    echo 'GAGAL pada stage Archive Artifact'
                }
            }
        }
    }

    post {
            success {
                echo 'CI BERHASIL'
                withCredentials([
                    string(credentialsId: 'telegram-bot-token', variable: 'TG_TOKEN'),
                    string(credentialsId: 'telegram-chat-id', variable: 'TG_CHAT_ID')
                ]) {
                    sh '''
                        set +x
                        MSG=$(printf '[CI BERHASIL]\\nJob: %s\\nBranch: %s\\nBuild: #%s\\nURL: %s' "$JOB_NAME" "${BRANCH_NAME:-unknown}" "$BUILD_NUMBER" "$BUILD_URL")
                        curl -sSf --max-time 15 -X POST "https://api.telegram.org/bot${TG_TOKEN}/sendMessage" --data-urlencode "chat_id=${TG_CHAT_ID}" --data-urlencode "text=${MSG}" > /dev/null
                    '''
                }
            }
            failure {
                echo 'CI GAGAL - periksa stage yang merah'
                withCredentials([
                    string(credentialsId: 'telegram-bot-token', variable: 'TG_TOKEN'),
                    string(credentialsId: 'telegram-chat-id', variable: 'TG_CHAT_ID')
                ]) {
                    sh '''
                        set +x
                        MSG=$(printf '[CI GAGAL]\\nJob: %s\\nBranch: %s\\nBuild: #%s\\nURL: %s' "$JOB_NAME" "${BRANCH_NAME:-unknown}" "$BUILD_NUMBER" "$BUILD_URL")
                        curl -sSf --max-time 15 -X POST "https://api.telegram.org/bot${TG_TOKEN}/sendMessage" --data-urlencode "chat_id=${TG_CHAT_ID}" --data-urlencode "text=${MSG}" > /dev/null
                    '''
                }
            }
        }
}