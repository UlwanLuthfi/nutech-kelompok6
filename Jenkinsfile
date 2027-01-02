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
    }

    post {
        success {
            echo 'CI BERHASIL'
        }
        failure {
            echo 'CI GAGAL - periksa stage yang merah'
        }
    }
}