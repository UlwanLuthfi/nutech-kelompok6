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
        }

        stage('Build') {
            steps {
                dir('app') {
                    sh 'npm ci'
                    sh 'npm run build'
                }
            }
        }

        stage('Unit Test') {
            steps {
                dir('app') {
                    // Menjalankan jest --coverage (otomatis gagal jika coverage < 70%)
                    sh 'npm test'
                }
            }
        }
    }
}